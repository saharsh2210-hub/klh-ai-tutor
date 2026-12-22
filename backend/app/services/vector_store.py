"""Course-isolated vector store & hybrid retriever.

Automatically uses ChromaDB + Sentence Transformers when installed (one isolated
collection per course_id). When those optional heavyweight packages are absent,
transparently uses a fast, persistent BM25 + TF-IDF cosine hybrid index stored
separately per course at backend/data/indices/{course_id}.json.

Chroma and local indices NEVER mix chunks across different courses.
"""
from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path
from typing import Any

from app.core.config import settings

INDEX_VERSION = 2

STOP_WORDS = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being", "of", "to",
    "in", "on", "for", "with", "as", "by", "at", "from", "or", "and", "not", "this",
    "that", "it", "its", "can", "will", "would", "should", "could", "have", "has",
    "had", "do", "does", "did", "what", "which", "who", "whom", "whose", "where",
    "when", "why", "how", "about", "into", "over", "after", "before", "between",
    "explain", "define", "describe", "tell", "me", "give", "course", "topic",
    "use", "used", "using", "their", "they", "them", "we", "our", "your", "you",
    "please", "simply", "simple", "words", "mean", "meaning", "work", "works",
    "working", "type", "types", "kind", "kinds", "help", "understand", "show",
    "list", "difference", "compare", "make", "makes", "much", "many", "also",
    "just", "very", "more", "most", "some", "any", "all", "get", "know",
}

TOKEN_RE = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9_+./-]*")


def stem_token(tok: str) -> str:
    """Lightweight deterministic suffix stemmer so debounce≈debouncing, layers≈layer, etc."""
    if len(tok) <= 3:
        return tok
    if tok.endswith("ies") and len(tok) > 4:
        return tok[:-3] + "y"
    if tok.endswith("ing") and len(tok) > 5:
        base = tok[:-3]
        if len(base) >= 3 and base[-1] == base[-2]:
            base = base[:-1]
        return base
    if tok.endswith("tion") and len(tok) > 6:
        return tok[:-3] + "t"
    if tok.endswith("ment") and len(tok) > 6:
        return tok[:-4]
    if tok.endswith("ed") and len(tok) > 4:
        base = tok[:-2]
        if len(base) >= 3 and base[-1] == base[-2]:
            base = base[:-1]
        return base
    if tok.endswith("es") and len(tok) > 4 and tok[-3] in "sxzho":
        return tok[:-2]
    if tok.endswith("s") and not tok.endswith("ss") and len(tok) > 3:
        return tok[:-1]
    if tok.endswith("e") and len(tok) > 4:
        return tok[:-1]
    return tok


def tokenize(text: str) -> list[str]:
    raw = [t.lower().strip("._-") for t in TOKEN_RE.findall(text)]
    out: list[str] = []
    for t in raw:
        if len(t) <= 1 or t in STOP_WORDS:
            continue
        out.append(stem_token(t))
    return out


def _check_chromadb_available() -> bool:
    if settings.USE_CHROMADB == "false":
        return False
    try:
        import chromadb  # noqa: F401
        import sentence_transformers  # noqa: F401
        return True
    except ImportError:
        return False


class LocalHybridStore:
    """Course-isolated persistent BM25 + TF-IDF cosine similarity store."""

    def __init__(self, indices_dir: Path) -> None:
        self.indices_dir = indices_dir
        self.indices_dir.mkdir(parents=True, exist_ok=True)
        self._cache: dict[str, dict[str, Any]] = {}

    def _path(self, course_id: str) -> Path:
        return self.indices_dir / f"{course_id}.json"

    def index_course(
        self,
        course_id: str,
        chunks: list[dict[str, Any]],
        source_signature: str = "",
    ) -> int:
        tokenized_docs = [tokenize(c["text"]) for c in chunks]
        df: Counter[str] = Counter()
        doc_lens: list[int] = []
        for toks in tokenized_docs:
            doc_lens.append(len(toks))
            for t in set(toks):
                df[t] += 1

        n_docs = len(chunks)
        avgdl = (sum(doc_lens) / n_docs) if n_docs else 1.0
        # Smoothed IDF floor prevents ubiquitous course acronyms (e.g. "ml", "ip") from collapsing to 0
        idf = {
            term: max(0.35, math.log((n_docs - freq + 0.5) / (freq + 0.5) + 1.0))
            for term, freq in df.items()
        }

        payload = {
            "course_id": course_id,
            "index_version": INDEX_VERSION,
            "source_signature": source_signature,
            "backend": "bm25-tfidf-local",
            "n_docs": n_docs,
            "avgdl": avgdl,
            "idf": idf,
            "chunks": [
                {
                    **chunk,
                    "tf": dict(Counter(toks)),
                    "dl": len(toks),
                }
                for chunk, toks in zip(chunks, tokenized_docs)
            ],
        }
        self._path(course_id).write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        self._cache[course_id] = payload
        return n_docs

    def load_course(self, course_id: str) -> dict[str, Any] | None:
        if course_id in self._cache:
            return self._cache[course_id]
        path = self._path(course_id)
        if not path.exists():
            return None
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return None
        self._cache[course_id] = data
        return data

    def needs_reindex(self, course_id: str, source_signature: str) -> bool:
        data = self.load_course(course_id)
        if not data or not data.get("chunks"):
            return True
        if int(data.get("index_version", 1)) != INDEX_VERSION:
            return True
        if source_signature and data.get("source_signature") != source_signature:
            return True
        return False

    def stats(self, course_id: str) -> tuple[int, str]:
        data = self.load_course(course_id)
        if not data:
            return 0, "not-indexed"
        return int(data.get("n_docs", 0)), str(data.get("backend", "bm25-tfidf-local"))

    def search(self, course_id: str, query: str, top_k: int = 5) -> list[dict[str, Any]]:
        data = self.load_course(course_id)
        if not data or not data.get("chunks"):
            return []

        q_toks = tokenize(query)
        if not q_toks:
            return []
        q_counts = Counter(q_toks)
        idf: dict[str, float] = data["idf"]
        avgdl: float = float(data["avgdl"] or 1.0)
        k1, b = 1.5, 0.75

        q_weights = {t: (1.0 + math.log(cnt)) * idf.get(t, 0.0) for t, cnt in q_counts.items()}
        q_norm = math.sqrt(sum(w * w for w in q_weights.values())) or 1.0

        results: list[dict[str, Any]] = []
        raw_bm25_scores: list[float] = []
        scored_items: list[dict[str, Any]] = []

        for chunk in data["chunks"]:
            # Enforce strict course isolation defensively
            if chunk.get("course_id") != course_id:
                continue
            tf_map: dict[str, int] = chunk.get("tf", {})
            dl = max(1, int(chunk.get("dl", 1)))

            bm25 = 0.0
            dot = 0.0
            matched_terms = 0
            for t in q_counts:
                freq = tf_map.get(t, 0)
                if freq <= 0:
                    continue
                matched_terms += 1
                t_idf = idf.get(t, 0.35)
                bm25 += t_idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (dl / avgdl))))
                d_w = (1.0 + math.log(freq)) * t_idf
                dot += q_weights[t] * d_w

            d_norm = math.sqrt(
                sum(((1.0 + math.log(cnt)) * idf.get(t, 0.35)) ** 2 for t, cnt in tf_map.items())
            ) or 1.0
            cosine = dot / (q_norm * d_norm)

            raw_bm25_scores.append(bm25)
            scored_items.append(
                {
                    "chunk_id": chunk["chunk_id"],
                    "source_file": chunk["source_file"],
                    "page_number": int(chunk["page_number"]),
                    "text": chunk["text"],
                    "bm25": bm25,
                    "cosine": cosine,
                    "matched_terms": matched_terms,
                }
            )

        max_bm25 = max(raw_bm25_scores) if raw_bm25_scores else 1.0
        for item in scored_items:
            if item["matched_terms"] == 0:
                score = 0.0
            else:
                norm_bm25 = (item["bm25"] / max_bm25) if max_bm25 > 0 else 0.0
                term_coverage = item["matched_terms"] / max(1, len(q_counts))
                # Blend keyword coverage + BM25 + cosine so short acronyms like "ML" rank cleanly
                score = 0.45 * norm_bm25 + 0.30 * item["cosine"] + 0.25 * term_coverage
            results.append(
                {
                    "chunk_id": item["chunk_id"],
                    "source_file": item["source_file"],
                    "page_number": item["page_number"],
                    "text": item["text"],
                    "score": round(float(score), 4),
                }
            )

        results.sort(key=lambda r: r["score"], reverse=True)
        return results[:top_k]


class ChromaVectorStore:
    """Optional ChromaDB + Sentence Transformers store (strictly one collection per course)."""

    def __init__(self, chroma_dir: Path, model_name: str) -> None:
        import chromadb
        from sentence_transformers import SentenceTransformer

        self.client = chromadb.PersistentClient(path=str(chroma_dir))
        self.embedder = SentenceTransformer(model_name)

    def _col_name(self, course_id: str) -> str:
        safe = re.sub(r"[^a-zA-Z0-9_-]", "_", course_id)
        return f"klh_course_{safe}"[:63]

    def index_course(self, course_id: str, chunks: list[dict[str, Any]], source_signature: str = "") -> int:
        name = self._col_name(course_id)
        try:
            self.client.delete_collection(name)
        except Exception:
            pass
        col = self.client.get_or_create_collection(name=name, metadata={"hnsw:space": "cosine"})
        if not chunks:
            return 0
        texts = [c["text"] for c in chunks]
        embeddings = self.embedder.encode(texts, normalize_embeddings=True).tolist()
        col.add(
            ids=[c["chunk_id"] for c in chunks],
            documents=texts,
            embeddings=embeddings,
            metadatas=[
                {
                    "course_id": course_id,
                    "source_file": c["source_file"],
                    "page_number": int(c["page_number"]),
                }
                for c in chunks
            ],
        )
        return len(chunks)

    def needs_reindex(self, course_id: str, source_signature: str) -> bool:
        cnt, _ = self.stats(course_id)
        return cnt == 0

    def stats(self, course_id: str) -> tuple[int, str]:
        try:
            col = self.client.get_collection(self._col_name(course_id))
            return col.count(), "chromadb-sentence-transformers"
        except Exception:
            return 0, "not-indexed"

    def search(self, course_id: str, query: str, top_k: int = 5) -> list[dict[str, Any]]:
        try:
            col = self.client.get_collection(self._col_name(course_id))
        except Exception:
            return []
        q_emb = self.embedder.encode([query], normalize_embeddings=True).tolist()
        res = col.query(query_embeddings=q_emb, n_results=top_k, where={"course_id": course_id})
        out: list[dict[str, Any]] = []
        ids = res.get("ids", [[]])[0]
        docs = res.get("documents", [[]])[0]
        metas = res.get("metadatas", [[]])[0]
        dists = res.get("distances", [[]])[0]
        for cid, doc, meta, dist in zip(ids, docs, metas, dists):
            score = max(0.0, 1.0 - float(dist))
            out.append(
                {
                    "chunk_id": cid,
                    "source_file": meta["source_file"],
                    "page_number": int(meta["page_number"]),
                    "text": doc,
                    "score": round(score, 4),
                }
            )
        return out


class VectorStoreFacade:
    """Unified interface selecting ChromaDB+ST if installed, else LocalHybridStore."""

    def __init__(self) -> None:
        self._chroma: ChromaVectorStore | None = None
        if _check_chromadb_available():
            try:
                self._chroma = ChromaVectorStore(settings.CHROMA_DIR, settings.EMBEDDING_MODEL)
            except Exception:
                self._chroma = None
        self._local = LocalHybridStore(settings.INDICES_DIR)

    @property
    def active_backend(self) -> str:
        return "chromadb-sentence-transformers" if self._chroma else "bm25-tfidf-local"

    def index_course(
        self,
        course_id: str,
        chunks: list[dict[str, Any]],
        source_signature: str = "",
    ) -> tuple[int, str]:
        if self._chroma:
            return self._chroma.index_course(course_id, chunks, source_signature), "chromadb-sentence-transformers"
        return self._local.index_course(course_id, chunks, source_signature), "bm25-tfidf-local"

    def needs_reindex(self, course_id: str, source_signature: str) -> bool:
        if self._chroma:
            return self._chroma.needs_reindex(course_id, source_signature)
        return self._local.needs_reindex(course_id, source_signature)

    def stats(self, course_id: str) -> tuple[int, str]:
        if self._chroma:
            return self._chroma.stats(course_id)
        return self._local.stats(course_id)

    def search(self, course_id: str, query: str, top_k: int = 5) -> list[dict[str, Any]]:
        if self._chroma:
            return self._chroma.search(course_id, query, top_k=top_k)
        return self._local.search(course_id, query, top_k=top_k)


vector_store = VectorStoreFacade()
