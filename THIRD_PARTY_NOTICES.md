# Data and pretrained-model attribution

CUAD: The Atticus Project; Dan Hendrycks, Collin Burns, Anya Chen, and Spencer Ball. *CUAD: An Expert-Annotated NLP Dataset for Legal Contract Review* (2021). https://www.atticusprojectai.org/cuad/ . Dataset license: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/).

The sample contracts and error-table excerpts are derived from CUAD. DealLens changes their representation to text windows, five-category labels, model scores, and diligence questions. The source annotations and source text remain attributable to CUAD; no expert endorsement of DealLens is implied.

DistilBERT checkpoint: `distilbert/distilbert-base-uncased`, https://huggingface.co/distilbert/distilbert-base-uncased , Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0). Fine-tuned checkpoints are derived from these weights. Modifications: additional classification head and supervised fine-tuning on the five selected CUAD categories.

BERT-tiny pilot: `prajjwal1/bert-tiny`, https://huggingface.co/prajjwal1/bert-tiny , MIT model-card license. This pilot is documented in the development record; it is not the main deployed model.

Python dependencies retain their own licenses. The source repository does not bundle their installed packages.
