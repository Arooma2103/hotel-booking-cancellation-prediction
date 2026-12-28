# Booking Watch — Website Source

Interactive hotel booking cancellation dashboard and prediction game by Arooma Sohail.

Live website: https://booking-watch-arooma-capstone.pastelmimosa4.chatgpt.site/

## Run locally

Requires Python 3 (used only to serve static files). No npm installation is needed.

From the repository root:

```bash
cd website
python3 -m http.server 8000
```

On Windows, use `py -m http.server 8000` if `python3` is unavailable.

Open http://localhost:8000 in a browser. Use a local server rather than double-clicking index.html, because the app loads JavaScript modules and JSON files.

## Use the application

- Select **Try sample bookings** to rank 120 example bookings.
- Upload a CSV following `sample-bookings.csv` to rank your own batch.
- The highest-risk 25% of each batch (rounded up) are recommended for review.
- Explore filters, booking details, the lead-time scenario slider and CSV export.
- Open **Prediction game** to guess historical outcomes and compare with the model.

## Files

- `index.html`: page structure.
- `style.css`, `interactive.css`: layout and visual styling.
- `app.mjs`: dashboard and game interactions.
- `ui-logic.mjs`: interface helpers.
- `inference.mjs`: feature engineering, preprocessing, tree inference and CSV handling.
- `model.json`: exported preprocessing parameters and 100 Random Forest trees.
- `samples.json`: historical examples used by the demo/game.
- `sample-bookings.csv`: example upload format.
- `assets/`: hotel illustration.

The model runs locally in the browser. Its score is a ranking signal, not a calibrated cancellation probability. The 25% review policy is an illustrative project assumption. Historical examples and model scores do not establish production readiness.

## Export provenance

Prepared from the saved website source archive available in the capstone workspace. A fresh pull of the hosted source repository could not be verified because its TLS certificate chain was unavailable in this execution environment. No hosting credentials or platform Git metadata are included.
