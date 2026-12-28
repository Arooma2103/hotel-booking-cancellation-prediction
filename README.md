# Hotel Booking Cancellation Prediction

A machine learning capstone project that predicts whether a hotel booking will be cancelled and helps hotel staff prioritise bookings for follow-up.

## Problem Statement

Hotel cancellations make it difficult to plan room availability and staffing. This project uses historical booking information to identify bookings with a higher cancellation risk.

This is a **binary classification** problem:

- **0:** Not cancelled
- **1:** Cancelled

## Interactive Website

[Open Booking Watch — Hotel Cancellation Lab](https://booking-watch-arooma-capstone.pastelmimosa4.chatgpt.site/)

Explore the booking dashboard and interactive cancellation game to understand the project and its results.

The website is a demonstration of the project. Its displayed results do not guarantee the outcome of a future booking.

## Dataset

The project uses the **Hotel Booking Demand** dataset, containing real historical records from two Portuguese hotels.

- **119,390 bookings**
- **32 original columns**
- Scheduled arrivals from July 2015 to August 2017
- Target variable: `is_canceled`

## Data Preparation

The preprocessing included:

- Handling missing numerical and categorical values.
- Removing information that reveals the cancellation outcome, such as final reservation status.
- Encoding categorical features into numerical inputs.
- Scaling numerical features.
- Creating useful features, including total guests, total nights and previous cancellation ratio.
- Splitting bookings chronologically into training, validation and test groups.
- Fitting preprocessing steps on training data only.

Final dataset groups:

| Group | Bookings |
|---|---:|
| Training | 78,310 |
| Validation | 10,571 |
| Test | 6,579 |

## Models

Three classification models were compared:

1. Logistic Regression
2. Linear Support Vector Machine (SVM)
3. Random Forest

GridSearchCV tested different hyperparameter combinations using chronological internal validation folds. Recall guided hyperparameter selection, while precision and F1 were also monitored.

## Model Selection

The models were also compared at the same follow-up workload: flagging the highest-risk **25% of validation bookings**.

Random Forest identified the most cancellations under this rule and was selected as the final model.

## Final Test Results

The selected Random Forest flagged **1,645 of 6,579 test bookings**.

| Metric | Result |
|---|---:|
| Precision | 55.9% |
| Recall | 51.9% |
| F1 score | 53.8% |
| Average precision | 0.535 |

The model correctly identified **919 of 1,771 actual cancellations**.

In simple terms:

- About **56 out of every 100 flagged bookings** actually cancelled.
- The model caught about **52 out of every 100 actual cancellations**.

The 25% follow-up capacity is a project assumption, not a confirmed hotel operating requirement.

## Influential Features

Validation permutation importance highlighted:

- **Logistic Regression:** country, market segment and previous cancellation ratio.
- **Linear SVM:** country, market segment and previous cancellation ratio.
- **Random Forest:** country, lead time and market segment.

Feature importance shows which inputs the model relies on. It does not prove that a feature causes cancellation.

## How to Use the Project

### Website

1. Open the website link above.
2. Explore the booking dashboard and model results.
3. Try the interactive cancellation game.

### Notebook

1. Download or clone this repository.
2. Open the final `.ipynb` notebook in Jupyter Notebook or VS Code.
3. Install the Python packages imported in the notebook.
4. Follow the notebook's data-loading instructions.
5. Run the cells from top to bottom.

## Limitations

- The dataset represents two hotels and an older time period.
- Performance may change across hotels, seasons and guest groups.
- Some cancellations are missed, and some alerts are incorrect.
- The model supports staff decisions; it should not automatically cancel bookings or penalise guests.

## Repository Contents

- Final notebook: technical report, preprocessing, model training and evaluation.
- Final presentation: project overview, methods and results.
- Application source code: implementation of the interactive website.

## Author

Arooma Sohail  
General Assembly Data Science Capstone Project
