# DealLens

## [Open the live DealLens app ↗](https://peyton-ballantyne.github.io/deallens-live/)

Use the first public contract and select **Analyze contract**. Open **Anti-Assignment · Passage 39**, then read the ownership exception in passage 40. Try **Broader review** to see how the number of flags changes.

The three public CUAD contracts open with saved model scores. Paste text or choose a searchable PDF or UTF-8 TXT file for live inference in your browser. The fine-tuned DistilBERT model loads on first use with new text (about 266 MB). The TF-IDF and keyword options are lighter. No installation or account is required. Use public or synthetic material for this educational prototype.

This repository holds the browser deployment. The training code, report and project history are provided separately in the course submission. The browser build runs the exported PyTorch model through ONNX Runtime Web. It uses PDF.js for searchable PDFs. Review the signed source before relying on any flag.

[CUAD dataset](https://www.atticusprojectai.org/cuad/) · [Model and data credits](THIRD_PARTY_NOTICES.md) · [DistilBERT license](Apache-2.0.txt)
