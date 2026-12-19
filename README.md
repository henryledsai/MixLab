# MixLab · Concrete strength explorer

**Lê Văn Hiếu (Henry Le) · Data Science & AI · Version 1.0**

[**Open interactive demo ↗**](https://henryledsai.github.io/MixLab/) · [Test results](reports/metrics.json) · [Python pipeline](src/lab.py)

[![MixLab dashboard](reports/cover.png)](https://henryledsai.github.io/MixLab/)

## Chạy thử · Quick start

Tải mã nguồn, giải nén và mở [dist/index.html](dist/index.html) bằng Chrome hoặc Edge. Toàn bộ mô hình, phông chữ, biểu đồ và kết quả đều nằm trong HTML. Không cần Python, tài khoản hay mạng để dùng demo.

Download and extract the repository, then open `dist/index.html` locally. Compare two concrete mixes, adjust the ingredients, change curing age or inspect the held-out predictions. Switch to English with the EN button.

1. Mở mẫu A là M125, mẫu B là M117. Ở 28 ngày, A dự đoán 43,49 MPa, đo được 41,20 MPa. Vùng cam là khoảng dự đoán, chấm đen là quan sát.
2. Đổi sang 7 ngày. Giá trị dự đoán thay đổi và không có số đo A. Thử nhập 580 vào xi măng, kiểm tra cảnh báo ngoài miền huấn luyện. Bấm Đặt lại để phục hồi mẫu A đã chọn và tuổi 28.
3. Chọn M077 ở 28 ngày. Mô hình dự đoán 32,57 trong khi giá trị đo chỉ 16,50 MPa. Công thức này có 220,1 kg nước và 153,6 kg xi măng mỗi m³. Không đủ bằng chứng để quy sai số cho một thành phần.
4. Vào Kiểm định mô hình. Kiểm tra số liệu bên dưới, chuyển EN rồi xuất CSV. Tab mô phỏng xuất 18 dòng dự đoán, tab kiểm định xuất 195 dòng kiểm thử.

Mô hình phục vụ học tập. Không dùng cho nghiệm thu công trình, lập cấp phối thi công hay xác nhận an toàn. Giá trị nhập tự do chưa được kiểm tra tính khả thi vật lý.

## Question and design

Can we estimate strength for a formula whose seven ingredient quantities were never seen in training? The static HTML runs the trained model locally, including custom inputs. The test set is locked for the initial experiment. Browsing its errors makes it unsuitable for further unbiased tuning.

~~~mermaid
flowchart LR
 UCI[UCI XLS] --> G[Group by exact ingredients]
 G --> F[648 train rows]
 F --> V[5-fold group CV]
 V --> E[Refit winner]
 G --> C[187 calibration rows]
 C --> Q[Maximum residual per mix]
 E --> Q
 G --> T[195 test rows]
 Q --> T
 E --> W[Offline browser inference]
 T --> W
~~~

### Evidence

- [I-Cheng Yeh, Concrete Compressive Strength, UCI](https://doi.org/10.24432/C5PK67), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Downloaded 2026-12-19 UTC per build host. Unmodified archive in data/uci.zip. Derived splits, curves and numerical results by this project. URL and verified SHA-256 in reports/metrics.json. Font license in web/manrope.txt.
- 1,030 rows, 428 unique seven-component mixtures. No missing, nonfinite or negative values. All 25 exact repeat rows fall in training. Retained to reproduce the archive and because repeated measurements cannot be distinguished from copied records. This may overweight some mixtures. Similar but numerically distinct recipes are separate groups.
- Split using GroupShuffleSplit (42), then GroupShuffleSplit (43) on remaining groups. Train/calibration/test contain 256/86/86 groups. Train-only five-fold GroupKFold mean MAE in MPa was 13.57 for the median, 8.49 for standardized Ridge and 4.45 for ExtraTrees (128 trees, seed 42, sklearn defaults otherwise). Removed age increased ExtraTrees MAE to 9.50. Row-wise KFold gave 3.26 with 59–71 shared formulas per fold. Different folds change difficulty too, so the gap alone does not isolate leakage.
- [Held-out results](reports/metrics.json) MAE 3.79 MPa, RMSE 5.08 MPa. Test MAE for days 1–7, 8–28 and 29+ was respectively 3.59, 3.79 and 3.93 MPa. Seven test rows exceed an individual training feature range and remain in evaluation.
- Group split conformal uses the largest absolute residual across observed ages per calibration group. The 79th of 86 ordered maxima gives ±12.52 MPa at a 90% target. Width 25.04 MPa, 82/86 groups fully covered and 191/195 rows covered. Exchangeability of complete groups is required. This is marginal coverage over groups, not a guarantee for arbitrary edits, all possible ages or sites. Unclipped intervals may include negative values. Tree curves are visual guides between predictions, with no monotonicity constraint.
- reports/rows.json contains group ID, seven quantities in kg/m³ in metrics.json order, age in days, observed and predicted MPa. reports/mixes.json stores predictions at preset and observed ages. IDs are one-based in lexicographic ingredient order. Browser inference rounds features to float32 as in sklearn. No external requests are required for computation.

### Reproduce

From the extracted project directory with Python 3.12 and network for dependency installation, run in PowerShell:

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe run.py setup
.\.venv\Scripts\python.exe run.py all
.\.venv\Scripts\python.exe run.py demo
~~~

On Linux, use `python3.12 -m venv .venv` and `.venv/bin/python` instead. After setup, `python run.py all` in an activated environment loads the snapshot, runs pytest and rebuilds the model, reports and page. Individual stages data, test and demo are available. The train, evaluate and build aliases each run the same complete fit and export to avoid stale artifacts. The demo server binds only to http://127.0.0.1:8044/ and stops with Ctrl+C.

Optional UI tests in a second terminal with Node.js: run `npm install --no-save playwright`, `npx playwright install chromium`, then `node tests/ui.cjs`. Set CHROME_PATH to use a local Chromium. The suite exports screenshots, checks mobile overflow, language, controls, CSV download and all 195 predictions against Python. Verified on Linux Chromium, not native Windows. The CI template in ci/check.yml runs Python checks only. To activate, add it under .github/workflows with workflow permissions. Revisit benchmark prose and fixed acceptance cases if changing data or model.

### GitHub Pages

The build writes identical self-contained pages to dist/ and docs/. Pages serves /docs from main. Run the complete build before committing changes to the model or interface.

### Credits

Built by Lê Văn Hiếu with AI assistance from Codex for implementation, tests and documentation. Data and font credits are listed above.
