"""Generate realistic demonstration course packs for KLH-AI Tutor.

IMPORTANT: All generated materials are original demonstration content created
solely for hackathon testing. They are NOT official KLH University teaching
materials or syllabi.
"""
from pathlib import Path
import json
import yaml
import pymupdf

ROOT = Path(__file__).resolve().parent.parent
COURSES_DIR = ROOT / "courses"

MAROON = (0.48, 0.07, 0.14)     # #7B1224
NAVY = (0.07, 0.14, 0.30)       # #12244D
GOLD = (0.76, 0.58, 0.18)       # #C2942E
TEXT = (0.12, 0.15, 0.22)
MUTED = (0.40, 0.44, 0.52)
LIGHT_BG = (0.96, 0.96, 0.98)


def write_pdf(out_path: Path, course_title: str, doc_title: str, pages: list[dict]) -> None:
    """Write a clean, searchable multi-page PDF with consistent headers & page numbers."""
    doc = pymupdf.open()
    for page_idx, p in enumerate(pages, start=1):
        page = doc.new_page(width=612, height=792)  # US Letter

        # Top header bar
        page.draw_rect(pymupdf.Rect(0, 0, 612, 54), color=None, fill=NAVY)
        page.draw_rect(pymupdf.Rect(0, 54, 612, 58), color=None, fill=MAROON)
        page.insert_text((42, 32), f"{course_title}  |  {doc_title}", fontsize=11, color=(1, 1, 1), fontname="helv")
        page.insert_text((470, 32), "DEMO MATERIAL", fontsize=8.5, color=GOLD, fontname="hebo")

        # Disclaimer banner on page 1
        y = 86
        if page_idx == 1:
            page.draw_rect(pymupdf.Rect(42, 70, 570, 100), color=GOLD, fill=(0.99, 0.97, 0.91), width=0.8)
            page.insert_text(
                (52, 89),
                "DEMONSTRATION CONTENT ONLY — Not official KLH University course material. Created for hackathon testing.",
                fontsize=8.5,
                color=(0.45, 0.30, 0.04),
                fontname="hebo",
            )
            y = 126

        # Page title
        page.insert_text((42, y), p["heading"], fontsize=17, color=MAROON, fontname="hebo")
        y += 10
        page.draw_line((42, y), (570, y), color=GOLD, width=1.2)
        y += 22

        # Sections on page
        for section in p["sections"]:
            page.insert_text((42, y), section["subheading"], fontsize=12, color=NAVY, fontname="hebo")
            y += 16

            # Wrap paragraph cleanly via insert_textbox
            for para in section["paragraphs"]:
                box_height = max(28, ((len(para) // 84) + 2) * 14)
                rect = pymupdf.Rect(42, y - 10, 570, y + box_height)
                rc = page.insert_textbox(
                    rect,
                    para,
                    fontsize=10.2,
                    fontname="helv",
                    color=TEXT,
                    lineheight=1.35,
                )
                # Adjust y based on remaining height returned by insert_textbox
                used = (box_height + 10) - max(0, rc)
                y += max(22, used + 4)

            if section.get("bullets"):
                for b in section["bullets"]:
                    bullet_text = f"•  {b}"
                    bh = max(20, ((len(bullet_text) // 78) + 2) * 13.5)
                    rect = pymupdf.Rect(54, y - 10, 566, y + bh)
                    rc = page.insert_textbox(
                        rect,
                        bullet_text,
                        fontsize=10,
                        fontname="helv",
                        color=TEXT,
                        lineheight=1.3,
                    )
                    used = (bh + 10) - max(0, rc)
                    y += max(17, used + 2)

            if section.get("callout"):
                c_text = section["callout"]
                ch = max(36, ((len(c_text) // 76) + 2) * 14) + 12
                bg = pymupdf.Rect(42, y - 4, 570, y + ch)
                page.draw_rect(bg, color=NAVY, fill=LIGHT_BG, width=0.6)
                page.draw_rect(pymupdf.Rect(42, y - 4, 46, y + ch), color=None, fill=MAROON)
                page.insert_textbox(
                    pymupdf.Rect(54, y + 4, 560, y + ch - 2),
                    c_text,
                    fontsize=9.6,
                    fontname="hebo",
                    color=NAVY,
                    lineheight=1.35,
                )
                y += ch + 12

            y += 8

        # Footer
        page.draw_line((42, 748), (570, 748), color=(0.82, 0.84, 0.88), width=0.6)
        page.insert_text(
            (42, 764),
            f"KLH-AI Tutor Demo Source  •  {doc_title}",
            fontsize=8.5,
            color=MUTED,
            fontname="helv",
        )
        page.insert_text(
            (515, 764),
            f"Page {page_idx} of {len(pages)}",
            fontsize=8.5,
            color=NAVY,
            fontname="hebo",
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(out_path)
    doc.close()


COURSE_SPECS = [
    {
        "dir": "machine-learning",
        "yaml": {
            "id": "machine-learning",
            "title": "Machine Learning Concept Tutor",
            "sdp_no": 42,
            "cluster": "D. Computing",
            "audience": "Second- and third-year B.Tech AI & DS students",
            "persona": "Clear, encouraging university lecturer who explains intuition first, then equations, then a worked example.",
            "notice": "Demonstration content only — sample study pack, not official KLH University syllabus material.",
            "topics": [
                "Supervised Learning Fundamentals",
                "Linear Regression",
                "Gradient Descent",
                "Classification & Logistic Regression",
                "Bias-Variance Tradeoff",
                "Model Evaluation Metrics",
            ],
            "modality_tasks": {
                "text": {"name": "explain_ml_concept", "extra_fields": ["intuition", "formula", "example"]},
                "image": {"name": "inspect_loss_curve", "extra_fields": ["diagnosis", "recommendation"]},
                "audio": {"name": "score_concept_explanation", "extra_fields": ["missing_points", "clarity_score"]},
            },
            "teach_settings": {
                "slides_min": 6,
                "slides_max": 8,
                "default_duration": 5,
                "voice_locale": "en-IN",
                "wpm": 140,
                "layouts": ["title", "objectives", "bullets", "compare", "worked_example", "summary"],
            },
            "refusal_rule": "Respond strictly with 'Not found in this course's sources' when retrieved course chunks do not support the answer.",
        },
        "pdf_file": "ml_foundations_demo.pdf",
        "doc_title": "ML Foundations Notes (Demo)",
        "pages": [
            {
                "heading": "1. Introduction to Machine Learning & Supervised Learning",
                "sections": [
                    {
                        "subheading": "What Is Machine Learning?",
                        "paragraphs": [
                            "Machine Learning (ML) is a subfield of artificial intelligence in which algorithms learn patterns directly from historical data instead of relying solely on hand-coded rules. A computer program is said to learn from experience E with respect to a task T and performance measure P if its performance at T, measured by P, improves with experience E.",
                        ],
                        "bullets": [
                            "Experience (E): historical dataset containing observations or interactions.",
                            "Task (T): predicting a house price, detecting spam emails, or grouping customers.",
                            "Performance Measure (P): accuracy, mean squared error, F1-score, or ROC-AUC.",
                        ],
                    },
                    {
                        "subheading": "Supervised vs Unsupervised vs Reinforcement Learning",
                        "paragraphs": [
                            "Supervised learning trains a model on labeled input-output pairs (x, y) so it can predict targets for unseen inputs. It divides into regression (continuous numeric outputs such as temperature or salary) and classification (discrete labels such as spam vs not spam). Unsupervised learning works on unlabeled data to discover clusters or latent structure, such as k-means clustering and principal component analysis (PCA). Reinforcement learning trains an agent through trial-and-error rewards in an environment.",
                        ],
                        "callout": "Key rule: If your training dataset includes ground-truth target labels y, the problem is supervised learning.",
                    },
                ],
            },
            {
                "heading": "2. Linear Regression & Hypothesis Function",
                "sections": [
                    {
                        "subheading": "Concept and Equation",
                        "paragraphs": [
                            "Linear Regression models a continuous target variable y as a weighted linear combination of input features x. For a single feature x, the hypothesis is h(x) = w * x + b, where w is the slope (weight) measuring how much y changes per unit increase in x, and b is the y-intercept (bias) giving the predicted value when x equals zero.",
                            "For multiple features (x1, x2, ..., xn), multivariate linear regression generalizes to h(x) = w1*x1 + w2*x2 + ... + wn*xn + b. The goal during training is to choose weights w and bias b that minimize prediction errors across the training set.",
                        ],
                        "bullets": [
                            "Assumptions: linear relationship between features and target, independent errors, and roughly constant error variance (homoscedasticity).",
                            "Residual: the vertical error e_i = y_i - y_hat_i between actual and predicted values.",
                            "Interpretability: linear models are easy to inspect because each coefficient quantifies feature impact.",
                        ],
                    },
                    {
                        "subheading": "Worked Example: Predicting Student Exam Score",
                        "paragraphs": [
                            "Suppose a fitted model learns score = 8.5 * study_hours + 32. A student who studies 6 hours is predicted to score 8.5 * 6 + 32 = 83 marks. If the actual score is 86, the residual error is 86 - 83 = +3 marks, meaning the model slightly under-predicted this observation.",
                        ],
                        "callout": "Formula: y_hat = w*x + b   |   Residual = y_actual - y_predicted",
                    },
                ],
            },
            {
                "heading": "3. Cost Functions & Mean Squared Error",
                "sections": [
                    {
                        "subheading": "Measuring Prediction Quality",
                        "paragraphs": [
                            "A cost function (or loss function) summarizes how badly a model's predictions disagree with ground-truth labels across all m training samples. Linear regression commonly uses Mean Squared Error (MSE): J(w, b) = (1 / (2m)) * sum((h(x_i) - y_i)^2). The factor of 1/2 simplifies the derivative during gradient-based optimization.",
                        ],
                        "bullets": [
                            "Squaring ensures positive and negative errors never cancel each other out.",
                            "Large errors are penalized quadratically, making MSE sensitive to extreme outliers.",
                            "RMSE (Root Mean Squared Error) takes the square root of MSE so error stays in the original target units.",
                            "MAE (Mean Absolute Error) averages |y_hat - y| and is more robust to outliers than MSE.",
                        ],
                    },
                    {
                        "subheading": "Worked Example: Computing MSE",
                        "paragraphs": [
                            "Consider three data points with actual values [4, 6, 10] and predictions [5, 5, 8]. The errors are [1, -1, -2], squared errors are [1, 1, 4], and the sum is 6. Standard MSE divides by m = 3 giving MSE = 6 / 3 = 2.0, and RMSE = sqrt(2.0) ≈ 1.414.",
                        ],
                        "callout": "MSE = (1/m) * sum((y_hat - y)^2)   |   Lower cost indicates a closer fit on training data.",
                    },
                ],
            },
            {
                "heading": "4. Gradient Descent Optimization",
                "sections": [
                    {
                        "subheading": "How Gradient Descent Finds the Minimum",
                        "paragraphs": [
                            "Gradient descent is an iterative optimization algorithm that minimizes a differentiable cost function J(w, b). Starting from initial parameter values, it computes the partial derivatives (gradients) of J with respect to each parameter and updates parameters in the opposite direction of the steepest upward slope.",
                        ],
                        "bullets": [
                            "Update rule for weight: w := w - alpha * (dJ/dw).",
                            "Update rule for bias: b := b - alpha * (dJ/db).",
                            "Learning rate (alpha): controls the step size taken on each iteration.",
                            "If alpha is too small, convergence is very slow; if alpha is too large, updates can overshoot and diverge.",
                        ],
                    },
                    {
                        "subheading": "Batch, Stochastic, and Mini-Batch Variants",
                        "paragraphs": [
                            "Batch gradient descent uses the entire training set to compute each gradient update, giving smooth convergence but high memory cost on huge datasets. Stochastic gradient descent (SGD) updates parameters using one random sample per step, which is fast and noisy. Mini-batch gradient descent strikes a practical balance by computing gradients on small batches of 32 to 256 samples.",
                        ],
                        "callout": "Feature scaling (standardization or min-max normalization) speeds up gradient descent when features have different magnitudes.",
                    },
                ],
            },
            {
                "heading": "5. Logistic Regression & Binary Classification",
                "sections": [
                    {
                        "subheading": "From Scores to Probabilities",
                        "paragraphs": [
                            "Despite its name, Logistic Regression is a classification algorithm. It passes a linear score z = w*x + b through the sigmoid (logistic) function sigma(z) = 1 / (1 + e^(-z)), which squashes any real number into the probability interval (0, 1). A default decision threshold of 0.5 assigns class 1 when probability >= 0.5 and class 0 otherwise.",
                        ],
                        "bullets": [
                            "When z = 0, sigma(0) = 0.5, defining the linear decision boundary.",
                            "Log loss (binary cross-entropy) replaces MSE so the cost function stays convex for gradient descent.",
                            "Adjusting the threshold trades off precision and recall for imbalanced problems such as disease screening.",
                        ],
                    },
                    {
                        "subheading": "Cross-Entropy Loss Intuition",
                        "paragraphs": [
                            "Binary cross-entropy penalizes confident wrong predictions heavily. If the true label is y = 1 and the model predicts p = 0.99, the loss -log(0.99) is near zero. If it predicts p = 0.01 when y = 1, the loss -log(0.01) jumps to about 4.61, pushing parameters strongly toward accurate probability calibration.",
                        ],
                    },
                ],
            },
            {
                "heading": "6. Bias-Variance Tradeoff, Overfitting & Regularization",
                "sections": [
                    {
                        "subheading": "Diagnosing Underfitting vs Overfitting",
                        "paragraphs": [
                            "Underfitting (high bias) occurs when a model is too simple to capture the underlying data pattern, resulting in high training error and high validation error. Overfitting (high variance) occurs when an overly complex model memorizes noise in the training data, producing very low training error but poor validation error on unseen samples.",
                        ],
                        "bullets": [
                            "Train/validation/test split: common ratios are 70/15/15 or 80/10/10; never tune hyperparameters on the test set.",
                            "k-Fold Cross-Validation splits data into k folds, trains k times, and averages validation scores for reliable estimates.",
                            "L2 regularization (Ridge) adds lambda * sum(w_j^2) to shrink weights smoothly without driving them to exact zero.",
                            "L1 regularization (Lasso) adds lambda * sum(|w_j|), encouraging sparsity and automatic feature selection.",
                        ],
                    },
                    {
                        "subheading": "Reading a Loss Curve",
                        "paragraphs": [
                            "On a learning curve plotting epoch vs loss, if training loss keeps decreasing while validation loss starts rising after epoch 15, the model has begun overfitting. Early stopping halts training near the minimum validation loss to preserve generalization.",
                        ],
                    },
                ],
            },
            {
                "heading": "7. Model Evaluation Metrics & Confusion Matrix",
                "sections": [
                    {
                        "subheading": "Why Accuracy Alone Can Mislead",
                        "paragraphs": [
                            "On an imbalanced dataset where 95% of emails are normal and only 5% are spam, a dummy classifier predicting 'normal' every time achieves 95% accuracy while catching zero spam. Evaluating classifiers therefore relies on the confusion matrix: True Positives (TP), False Positives (FP), True Negatives (TN), and False Negatives (FN).",
                        ],
                        "bullets": [
                            "Precision = TP / (TP + FP) — of items predicted positive, how many are truly positive.",
                            "Recall (Sensitivity) = TP / (TP + FN) — of all actual positives, how many did the model catch.",
                            "F1-Score = 2 * (Precision * Recall) / (Precision + Recall) — harmonic mean balancing precision and recall.",
                            "R-squared (R^2) for regression measures the fraction of target variance explained by the model.",
                        ],
                    },
                    {
                        "subheading": "Worked Example: Confusion Matrix Calculation",
                        "paragraphs": [
                            "Suppose a medical test gives TP = 40, FP = 10, FN = 10, and TN = 140. Precision = 40 / (40 + 10) = 0.80 (80%). Recall = 40 / (40 + 10) = 0.80 (80%). Accuracy = (40 + 140) / 200 = 0.90 (90%). F1-score = 0.80.",
                        ],
                        "callout": "Use high Recall when missing a positive is costly (e.g., cancer screening); use high Precision when false alarms are costly (e.g., spam blocking).",
                    },
                ],
            },
        ],
        "eval": [
            {"question": "What is the difference between supervised learning and unsupervised learning?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 1},
            {"question": "What are the three components E, T, and P in the definition of machine learning?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 1},
            {"question": "Explain the linear regression hypothesis equation h(x) = w*x + b and residuals.", "expected_source": "ml_foundations_demo.pdf", "expected_page": 2},
            {"question": "How does Mean Squared Error compare to MAE regarding outliers?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 3},
            {"question": "What happens in gradient descent if the learning rate alpha is too large?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 4},
            {"question": "Compare batch, stochastic, and mini-batch gradient descent.", "expected_source": "ml_foundations_demo.pdf", "expected_page": 4},
            {"question": "How does the sigmoid function map scores to probabilities in logistic regression?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 5},
            {"question": "Explain the difference between L1 Lasso and L2 Ridge regularization.", "expected_source": "ml_foundations_demo.pdf", "expected_page": 6},
            {"question": "What causes overfitting and how does early stopping help?", "expected_source": "ml_foundations_demo.pdf", "expected_page": 6},
            {"question": "Define precision, recall, and F1-score using TP, FP, and FN.", "expected_source": "ml_foundations_demo.pdf", "expected_page": 7},
        ],
    },
    {
        "dir": "embedded-systems",
        "yaml": {
            "id": "embedded-systems",
            "title": "Embedded Systems & IoT Tutor",
            "sdp_no": 16,
            "cluster": "C. Science & Engineering Labs",
            "audience": "Second- and third-year B.Tech ECE / AI & DS students",
            "persona": "Hands-on lab instructor who connects microcontroller registers and timing rules directly to real hardware wiring.",
            "notice": "Demonstration content only — sample study pack, not official KLH University syllabus material.",
            "topics": [
                "Microcontrollers vs Microprocessors",
                "GPIO & Interrupts",
                "Timers and PWM",
                "UART, SPI, and I2C Protocols",
                "ADC & Sensor Interfacing",
                "Real-Time Operating Systems (RTOS)",
            ],
            "modality_tasks": {
                "text": {"name": "explain_hardware_block", "extra_fields": ["pins", "timing_constraint", "lab_tip"]},
                "image": {"name": "check_circuit_diagram", "extra_fields": ["wiring_issues", "safety_check"]},
                "audio": {"name": "score_lab_viva", "extra_fields": ["missing_points", "terminology_score"]},
            },
            "teach_settings": {
                "slides_min": 6,
                "slides_max": 8,
                "default_duration": 5,
                "voice_locale": "en-IN",
                "wpm": 140,
                "layouts": ["title", "objectives", "bullets", "compare", "worked_example", "summary"],
            },
            "refusal_rule": "Respond strictly with 'Not found in this course's sources' when retrieved course chunks do not support the answer.",
        },
        "pdf_file": "embedded_systems_demo.pdf",
        "doc_title": "Embedded Systems Lab Notes (Demo)",
        "pages": [
            {
                "heading": "1. Embedded Systems Overview & MCU vs MPU",
                "sections": [
                    {
                        "subheading": "What Defines an Embedded System?",
                        "paragraphs": [
                            "An embedded system combines dedicated hardware and firmware to perform a specific control or sensing task reliably, often under strict power, memory, and real-time timing constraints. Examples include anti-lock braking controllers, smart insulin pumps, washing machine controllers, and IoT weather nodes.",
                        ],
                        "bullets": [
                            "Microcontroller (MCU): integrates CPU core, Flash program memory, SRAM, timers, ADC, and communication peripherals on a single chip (e.g., STM32, ESP32, ATmega328P).",
                            "Microprocessor (MPU): contains mainly the CPU core and relies on external RAM, storage, and I/O chips (e.g., ARM Cortex-A running Linux).",
                            "Tradeoff: MCUs win on cost, power, and instant deterministic startup; MPUs win on raw compute and rich OS support.",
                        ],
                    },
                    {
                        "subheading": "Harvard vs Von Neumann Architecture",
                        "paragraphs": [
                            "Von Neumann designs share one bus and memory space for both instructions and data, which can create a bottleneck. Harvard designs separate instruction and data memories with independent buses, allowing the CPU to fetch an instruction and read data in the same clock cycle.",
                        ],
                        "callout": "Choose an MCU for battery-powered sensor nodes; choose an MPU for vision gateways and HMI displays.",
                    },
                ],
            },
            {
                "heading": "2. GPIO Configuration & Interrupt Handling",
                "sections": [
                    {
                        "subheading": "General-Purpose Input/Output (GPIO)",
                        "paragraphs": [
                            "GPIO pins can be configured as digital inputs (reading buttons or switches) or digital outputs (driving LEDs, buzzers, or relay transistors). Input pins left disconnected float unpredictably due to electrical noise; internal pull-up or pull-down resistors guarantee a stable idle logic level.",
                        ],
                        "bullets": [
                            "Push-pull output actively drives both HIGH and LOW voltage levels.",
                            "Open-drain output only pulls LOW and requires an external pull-up resistor, making it ideal for shared buses.",
                            "Mechanical switch bounce produces rapid false transitions lasting 5–20 ms; handle via software or RC debouncing.",
                        ],
                    },
                    {
                        "subheading": "Polling vs Interrupts",
                        "paragraphs": [
                            "Polling continuously checks a status flag in a loop, wasting CPU cycles and energy. External interrupts pause the main loop only when a hardware event (rising, falling, or both edges) fires, invoking an Interrupt Service Routine (ISR). ISRs must remain short, avoid blocking delays, and declare shared variables as volatile in C so the compiler reloads them from memory.",
                        ],
                    },
                ],
            },
            {
                "heading": "3. Hardware Timers & Pulse Width Modulation (PWM)",
                "sections": [
                    {
                        "subheading": "Generating Accurate Delays & PWM",
                        "paragraphs": [
                            "Hardware timers increment or decrement a counter register on clock ticks divided by a prescaler. Unlike software delay loops, timers run independently of the CPU and enable exact interval measurement, waveform capture, and Pulse Width Modulation (PWM).",
                        ],
                        "bullets": [
                            "Duty Cycle = (T_on / T_period) * 100% — percentage of time a PWM signal stays HIGH.",
                            "Average voltage approx = Duty Cycle * V_cc for resistive or filtered loads.",
                            "Applications: LED dimming, DC motor speed control, servo angle positioning (typically 50 Hz, 1–2 ms pulse width).",
                        ],
                    },
                    {
                        "subheading": "Worked Example: PWM Frequency & Average Voltage",
                        "paragraphs": [
                            "A 3.3 V microcontroller drives an LED with a 1 kHz PWM signal (period T = 1 ms). If the compare register keeps the pin HIGH for 0.25 ms, the duty cycle is 25% and the effective average voltage is 0.25 * 3.3 V = 0.825 V.",
                        ],
                    },
                ],
            },
            {
                "heading": "4. Serial Communication: UART, SPI, and I2C",
                "sections": [
                    {
                        "subheading": "Comparing the Three Core Buses",
                        "paragraphs": [
                            "UART (Universal Asynchronous Receiver-Transmitter) uses two wires (TX, RX) with no shared clock; both sides must agree on the same baud rate such as 9600 or 115200 bps. Each frame contains a start bit, 8 data bits, optional parity bit, and 1 stop bit.",
                            "SPI (Serial Peripheral Interface) is synchronous and full-duplex using four wires: SCLK, MOSI, MISO, and Chip Select (CS). It supports very high speeds (often 10+ MHz) for SD cards and TFT displays, requiring one CS pin per peripheral.",
                            "I2C (Inter-Integrated Circuit) is a synchronous two-wire multi-device bus using SDA (data) and SCL (clock) with open-drain pull-up resistors. Each slave has a 7-bit address, making I2C ideal for wiring many low-speed sensors (typical 100 kHz standard or 400 kHz fast mode).",
                        ],
                        "callout": "Quick choice: Debug console → UART  |  High-speed display/SD → SPI  |  Multiple sensors on 2 pins → I2C.",
                    },
                ],
            },
            {
                "heading": "5. Analog-to-Digital Conversion (ADC) & Sensors",
                "sections": [
                    {
                        "subheading": "Resolution, Quantization, and Sampling",
                        "paragraphs": [
                            "An ADC converts a continuous analog voltage (such as a thermistor divider or microphone output) into a discrete binary integer. An N-bit ADC provides 2^N quantization levels across its reference voltage V_ref. The step size (LSB) equals V_ref / (2^N - 1) or V_ref / 2^N.",
                        ],
                        "bullets": [
                            "For a 12-bit ADC with V_ref = 3.3 V: 4096 levels, step size approx 0.806 mV per count.",
                            "Nyquist-Shannon theorem: sampling frequency f_s must be strictly greater than twice the highest signal frequency (f_s > 2 * f_max) to prevent aliasing.",
                            "An anti-aliasing low-pass filter removes frequencies above f_s / 2 before sampling.",
                        ],
                    },
                    {
                        "subheading": "Worked Example: Reading a 10-bit ADC",
                        "paragraphs": [
                            "On a 10-bit ADC (0 to 1023) with V_ref = 5.0 V, a raw reading of 512 corresponds to V_in = (512 / 1023) * 5.0 V ≈ 2.50 V.",
                        ],
                    },
                ],
            },
            {
                "heading": "6. Real-Time Operating Systems (RTOS) & Watchdogs",
                "sections": [
                    {
                        "subheading": "Deterministic Scheduling & Reliability",
                        "paragraphs": [
                            "A Real-Time Operating System (such as FreeRTOS) schedules multiple tasks deterministically according to strict priorities and deadlines. Hard real-time systems (airbags, pacemakers) must never miss a deadline, whereas soft real-time systems (audio/video streaming) tolerate occasional late frames with degraded quality.",
                        ],
                        "bullets": [
                            "Preemptive priority scheduler interrupts lower-priority tasks immediately when a higher-priority task becomes ready.",
                            "Mutexes protect shared resources and help prevent race conditions; priority inheritance mitigates priority inversion.",
                            "Watchdog timer (WDT): a hardware counter that resets the MCU if firmware hangs and fails to refresh ('pet') the timer in time.",
                        ],
                        "callout": "Always enable a hardware watchdog in unattended field-deployed IoT devices.",
                    },
                ],
            },
        ],
        "eval": [
            {"question": "What is the difference between a microcontroller and a microprocessor?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 1},
            {"question": "How does Harvard architecture differ from Von Neumann architecture?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 1},
            {"question": "Why are pull-up or pull-down resistors needed on GPIO inputs?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 2},
            {"question": "Why should shared variables modified inside an ISR be declared volatile?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 2},
            {"question": "How is PWM duty cycle defined and what is the average voltage at 25% of 3.3V?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 3},
            {"question": "Compare UART, SPI, and I2C in terms of wires and typical use cases.", "expected_source": "embedded_systems_demo.pdf", "expected_page": 4},
            {"question": "Why does I2C require pull-up resistors on SDA and SCL?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 4},
            {"question": "What is the step size of a 12-bit ADC with a 3.3V reference?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 5},
            {"question": "State the Nyquist-Shannon sampling theorem to avoid aliasing.", "expected_source": "embedded_systems_demo.pdf", "expected_page": 5},
            {"question": "What is the difference between hard and soft real-time systems and what does a watchdog timer do?", "expected_source": "embedded_systems_demo.pdf", "expected_page": 6},
        ],
    },
    {
        "dir": "computer-networks",
        "yaml": {
            "id": "computer-networks",
            "title": "Computer Networks Concept Tutor",
            "sdp_no": 39,
            "cluster": "E. Systems & Infrastructure",
            "audience": "Second- and third-year B.Tech CSE / AI & DS students",
            "persona": "Crisp systems engineer who traces packets layer by layer with concrete header fields and everyday analogies.",
            "notice": "Demonstration content only — sample study pack, not official KLH University syllabus material.",
            "topics": [
                "OSI & TCP/IP Models",
                "IPv4 Addressing & Subnetting",
                "TCP vs UDP Transport",
                "DNS & HTTP Lifecycle",
                "Routing Protocols (OSPF & BGP)",
                "Network Security & TLS",
            ],
            "modality_tasks": {
                "text": {"name": "trace_packet_flow", "extra_fields": ["layers", "protocol_headers", "example"]},
                "image": {"name": "inspect_network_topology", "extra_fields": ["bottlenecks", "fix"]},
                "audio": {"name": "score_protocol_viva", "extra_fields": ["missing_steps", "accuracy_score"]},
            },
            "teach_settings": {
                "slides_min": 6,
                "slides_max": 8,
                "default_duration": 5,
                "voice_locale": "en-IN",
                "wpm": 140,
                "layouts": ["title", "objectives", "bullets", "compare", "worked_example", "summary"],
            },
            "refusal_rule": "Respond strictly with 'Not found in this course's sources' when retrieved course chunks do not support the answer.",
        },
        "pdf_file": "computer_networks_demo.pdf",
        "doc_title": "Computer Networks Study Notes (Demo)",
        "pages": [
            {
                "heading": "1. OSI 7-Layer & TCP/IP Reference Models",
                "sections": [
                    {
                        "subheading": "Why Layered Architecture Matters",
                        "paragraphs": [
                            "Computer networks separate communication into modular layers so changes in physical media (Wi-Fi vs fiber) do not break web applications. As data travels down the sender stack, each layer wraps the payload with its own header — a process called encapsulation. The receiver performs decapsulation in reverse order.",
                        ],
                        "bullets": [
                            "OSI layers (top to bottom): Application, Presentation, Session, Transport, Network, Data Link, Physical.",
                            "TCP/IP 4-layer model: Application, Transport, Internet, Link (Network Access).",
                            "Protocol Data Units (PDUs): Data/Message (App), Segment/Datagram (Transport), Packet (Network), Frame (Data Link), Bits (Physical).",
                        ],
                    },
                    {
                        "subheading": "Key Hardware per Layer",
                        "paragraphs": [
                            "Repeaters and hubs operate at Layer 1 (Physical). Switches forward Ethernet frames using MAC addresses at Layer 2 (Data Link). Routers forward IP packets across different subnets using routing tables at Layer 3 (Network).",
                        ],
                    },
                ],
            },
            {
                "heading": "2. IPv4 Addressing, CIDR & Subnetting",
                "sections": [
                    {
                        "subheading": "Structure of an IPv4 Address",
                        "paragraphs": [
                            "An IPv4 address is a 32-bit identifier written in dotted-decimal notation (four octets, 0–255 each). Classless Inter-Domain Routing (CIDR) writes an address with a prefix length such as 192.168.10.0/24, meaning the first 24 bits identify the network and the remaining 8 bits identify hosts.",
                        ],
                        "bullets": [
                            "Usable hosts = 2^(32 - prefix) - 2 (reserving the network address and broadcast address).",
                            "Private IPv4 ranges (RFC 1918): 10.0.0.0/8, 172.16.0.0/12, and 192.168.0.0/16.",
                            "NAT (Network Address Translation) maps many private LAN devices onto one or few public IPv4 addresses.",
                        ],
                    },
                    {
                        "subheading": "Worked Example: Subnetting /26",
                        "paragraphs": [
                            "For 192.168.1.0/26, host bits = 32 - 26 = 6. Total addresses = 2^6 = 64, usable hosts = 64 - 2 = 62. The network address is 192.168.1.0, usable hosts span 192.168.1.1 to 192.168.1.62, and the broadcast address is 192.168.1.63. Subnet mask is 255.255.255.192.",
                        ],
                    },
                ],
            },
            {
                "heading": "3. Transport Layer: TCP vs UDP",
                "sections": [
                    {
                        "subheading": "Reliable Streams vs Fast Datagrams",
                        "paragraphs": [
                            "TCP (Transmission Control Protocol) is connection-oriented and guarantees reliable, ordered, byte-stream delivery using sequence numbers, acknowledgments (ACK), retransmissions, flow control (sliding window), and congestion control. Before exchanging data, TCP performs a three-way handshake: SYN → SYN-ACK → ACK.",
                            "UDP (User Datagram Protocol) is connectionless with minimal 8-byte header overhead and no guaranteed delivery or ordering. It suits latency-sensitive traffic such as VoIP, live gaming, DNS queries, and streaming video.",
                        ],
                        "callout": "TCP handshake = SYN, SYN-ACK, ACK  |  TCP header >= 20 bytes vs UDP header = 8 bytes.",
                    },
                ],
            },
            {
                "heading": "4. Application Layer: DNS & HTTP Lifecycle",
                "sections": [
                    {
                        "subheading": "What Happens When You Open a URL",
                        "paragraphs": [
                            "First, the browser resolves the domain name to an IP address using DNS (Domain Name System), typically over UDP port 53. If missing from the browser/OS cache, a recursive resolver queries the root server, TLD server (.edu, .com), and authoritative nameserver.",
                            "Next, the client establishes a TCP connection to port 80 (HTTP) or port 443 (HTTPS), completes a TLS handshake for encryption, and sends an HTTP request (GET, POST, PUT, DELETE). Common status codes include 200 OK, 301 Moved Permanently, 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, and 500 Internal Server Error.",
                        ],
                        "bullets": [
                            "HTTP/1.1 is text-based and supports persistent connections (keep-alive).",
                            "HTTP/2 introduces binary framing and multiplexing over a single TCP connection.",
                            "HTTP/3 runs over QUIC (UDP-based) to cut connection setup latency and eliminate TCP head-of-line blocking.",
                        ],
                    },
                ],
            },
            {
                "heading": "5. Routing Algorithms & Protocols: OSPF & BGP",
                "sections": [
                    {
                        "subheading": "Intra-Domain vs Inter-Domain Routing",
                        "paragraphs": [
                            "Distance-vector protocols (like RIP) share routing tables with direct neighbors and use hop count, suffering from slow convergence and count-to-infinity issues. Link-state protocols like OSPF (Open Shortest Path First) flood topology information inside an Autonomous System (AS) and run Dijkstra's shortest-path algorithm locally.",
                            "Between separate Autonomous Systems across the global internet, BGP (Border Gateway Protocol) acts as a path-vector protocol that chooses routes based on policy rules, AS-PATH length, and commercial peering agreements rather than raw hop count alone.",
                        ],
                        "callout": "Inside one organization (AS) → OSPF (Dijkstra)  |  Between ISPs on the Internet → BGP (path-vector policy).",
                    },
                ],
            },
            {
                "heading": "6. Network Security, Firewalls & TLS",
                "sections": [
                    {
                        "subheading": "Confidentiality, Integrity & Authentication",
                        "paragraphs": [
                            "TLS (Transport Layer Security) secures HTTPS traffic by combining asymmetric cryptography (for authenticating the server via X.509 certificates and securely exchanging keys via Diffie-Hellman) with fast symmetric encryption (such as AES-GCM or ChaCha20) for bulk payload transfer.",
                        ],
                        "bullets": [
                            "Confidentiality: encryption prevents eavesdroppers from reading packets.",
                            "Integrity: cryptographic hashes/MACs (HMAC, AEAD tags) detect packet tampering.",
                            "Authentication: digital certificates signed by a Certificate Authority (CA) verify server identity.",
                            "Stateful firewalls track active connection state rather than filtering packets blindly by port alone.",
                        ],
                    },
                ],
            },
        ],
        "eval": [
            {"question": "List the Protocol Data Units (PDUs) across the OSI/TCP-IP layers.", "expected_source": "computer_networks_demo.pdf", "expected_page": 1},
            {"question": "Which layers do hubs, switches, and routers operate at?", "expected_source": "computer_networks_demo.pdf", "expected_page": 1},
            {"question": "How many usable host addresses are in a /26 IPv4 subnet?", "expected_source": "computer_networks_demo.pdf", "expected_page": 2},
            {"question": "What are the RFC 1918 private IPv4 address ranges?", "expected_source": "computer_networks_demo.pdf", "expected_page": 2},
            {"question": "Explain the TCP three-way handshake and compare TCP vs UDP headers.", "expected_source": "computer_networks_demo.pdf", "expected_page": 3},
            {"question": "When should an application use UDP instead of TCP?", "expected_source": "computer_networks_demo.pdf", "expected_page": 3},
            {"question": "Walk through recursive DNS resolution steps when loading a website.", "expected_source": "computer_networks_demo.pdf", "expected_page": 4},
            {"question": "How does HTTP/3 improve upon HTTP/2 and HTTP/1.1?", "expected_source": "computer_networks_demo.pdf", "expected_page": 4},
            {"question": "Compare OSPF and BGP in terms of scope and algorithm.", "expected_source": "computer_networks_demo.pdf", "expected_page": 5},
            {"question": "How does TLS combine asymmetric and symmetric cryptography?", "expected_source": "computer_networks_demo.pdf", "expected_page": 6},
        ],
    },
]


def main() -> None:
    for spec in COURSE_SPECS:
        cdir = COURSES_DIR / spec["dir"]
        (cdir / "sources").mkdir(parents=True, exist_ok=True)
        (cdir / "eval").mkdir(parents=True, exist_ok=True)

        # Write course.yaml
        yaml_path = cdir / "course.yaml"
        yaml_path.write_text(yaml.safe_dump(spec["yaml"], sort_keys=False, allow_unicode=True), encoding="utf-8")

        # Write demo PDF
        pdf_path = cdir / "sources" / spec["pdf_file"]
        write_pdf(pdf_path, spec["yaml"]["title"], spec["doc_title"], spec["pages"])

        # Write eval/questions.jsonl
        eval_path = cdir / "eval" / "questions.jsonl"
        lines = [json.dumps(item, ensure_ascii=False) for item in spec["eval"]]
        eval_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

        print(f"Generated course pack '{spec['dir']}' -> {pdf_path.name} ({len(spec['pages'])} pages), {len(spec['eval'])} eval Qs")


if __name__ == "__main__":
    main()
