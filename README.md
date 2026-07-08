# Sign Language Translator

The **Sign Language Translator** is a machine learning project designed to translate sign language gestures into text using a Neural Network built with LSTM and Dense layers. This project empowers users to effortlessly collect their own custom sign language datasets, train personalized models, and perform real-time gesture recognition with automatic grammar correction.

### Key Features
- **Custom Dataset Creation**: An intuitive and user-friendly data collection process for recording customized hand gesture datasets.
- **Deep Learning Architecture**: Trains a robust Neural Network utilizing Long Short-Term Memory (LSTM) and Dense layers for sequence prediction.
- **Real-Time Recognition**: Provides live predictions of hand gestures based on accurate hand landmarks.
- **Grammar Correction**: Integrates the `language_tool_python` library to ensure predicted sentences are grammatically correct.
- **Advanced Tracking**: Utilizes the Google MediaPipe Holistic pipeline for highly precise hand tracking.

<p align="center"> <img src="img/1_1.gif" alt="Real-time translation demonstration" width="450"/> </p>

## Overview

This project provides an accessible framework for individuals to train their own Neural Network by easily recording a hand gesture dataset. The workflow is divided into three primary stages:
1. **Data Collection**
2. **Model Training**
3. **Real-Time Predictions**

## 1. Data Collection

To generate a custom dataset, users can leverage the [`data_collection.py`](https://github.com/dgovor/Sign-Language-Translator/blob/main/data_collection.py) script. The script is highly configurable, allowing users to define specific signs, the number of sequences per sign, the number of frames per sequence, and the output directory for the dataset. Once configured, the recording process is seamless. 

> **Note:** For optimal model generalization, it is highly recommended to record a diverse set of sequences by varying hand positions, angles, and distances from the camera.

The project relies on the [MediaPipe Holistic](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/holistic.md) pipeline to extract hand landmarks. Choosing Holistic over [MediaPipe Hands](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/hands.md) ensures future scalability for facial and full-body pose tracking. The pipeline processes video frames and outputs localized landmarks for the pose, face, and both hands. Currently, the script extracts only hand coordinates, resulting in 126 distinct data points per frame (21 landmarks per hand, each containing _x_, _y_, and _z_ coordinates).

## 2. Model Training

Once the dataset is collected, the next phase is model training. The dataset is automatically partitioned into training (90%) and testing (10%) subsets. The testing subset evaluates the model's accuracy, providing a reliable metric for its real-world performance.

The Neural Network is constructed using a Sequential model architecture comprising three LSTM layers and two Dense layers. The first four layers use the ReLU activation function, while the final output layer employs Softmax. The model is optimized using the Adam algorithm, ensuring efficient parameter updates during training.

After compilation, the training process begins. Users define the training subset, corresponding labels, and the desired number of epochs. Depending on the dataset size and epoch count, training may take several minutes. Following the training phase, the model is evaluated against the testing subset to verify its predictive accuracy.

## 3. Real-Time Predictions

In the final stage, the trained Neural Network is deployed for real-world application. The script captures live video frames and processes them through the [MediaPipe Holistic](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/holistic.md) pipeline to extract hand landmarks. 

Landmarks are continuously appended to a sequence array. Once a sequence of 10 frames is accumulated, it is fed into the Neural Network to predict the current sign. The recognized word is added to a running sentence, with automatic capitalization applied where necessary. 

- Press **"Enter"** to finalize the sentence and perform a grammar check using the `language_tool_python` library.
- Press **"Spacebar"** to clear the current sentence and start over.

## Conclusion

By merging advanced deep learning techniques with real-time computer vision, the Sign Language Translator serves as a powerful tool to bridge the communication gap between sign language users and non-signers, fostering a more inclusive environment for the deaf and hard-of-hearing community.

## Getting Started

Follow these steps to set up, run, and customize the Sign Language Translator on any computer.

### Prerequisites
- **Python 3.9 - 3.10**
- **Node.js** (for running the React frontend web app)
- **Java 8.0+** (required by the LanguageTool grammar checker)

---

## 1. Installation & Setup

### Step A: Clone the Repository
```bash
git clone https://github.com/ekagrazi/Sing-Language-Translator
cd Sing-Language-Translator
```

### Step B: Python Backend Setup
Set up a Python virtual environment to keep your packages clean:

**On Windows:**
```powershell
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
```

### Step C: React Frontend Setup
Navigate to the `frontend` folder and install dependencies:
```bash
cd frontend
npm install
cd ..
```

---

## 2. How to Run the Project

You can run this project in two ways: as a **Desktop Application** or as a **Web Application**.

### Option 1: Run the Desktop Application
This option launches a lightweight OpenCV camera window directly on your computer:
```bash
python main.py
```
- Make gestures in front of the camera (it will predict words like *hello*, *my*, *name*, etc.).
- Press **Spacebar** to clear the current text buffer.
- Press **Enter** to run grammar correction on the sentence.
- Close the camera window to exit.

### Option 2: Run the Web Application
This option runs the modern React UI that communicates with a FastAPI server via WebSockets.

1. **Start the FastAPI Backend:**
   ```bash
   uvicorn api:app --reload
   ```
   *The backend runs at `http://127.0.0.1:8000`.*

2. **Start the React Frontend:**
   In a new terminal window:
   ```bash
   cd frontend
   npm run dev
   ```
   *Open the URL shown in the terminal (usually `http://localhost:5173`) in your browser.*

---

## 3. How to Train on Your Own Custom Gestures

If you want to modify the action set, add new gestures, or improve accuracy, follow these steps:

### Step 1: Record Custom Gestures
Run the collection script:
```bash
python data_collection.py
```
- The terminal will ask if you want to use the default signs or enter custom ones.
- Enter your custom signs as a comma-separated list (e.g., `hello,world,thanks`) and press **Enter**.
- The script will configure itself automatically and create the required directories.
- Follow the on-screen camera prompts.
- Press **Spacebar** to record each of the 30 sequences (10 frames each) per action.
- The landmarks will be saved in the `data/` directory.

### Step 2: Train the Model
Once data is collected, train the LSTM Neural Network:
```bash
python model.py
```
- This script reads the folders inside `data/`, automatically splits them, trains the LSTM model, and outputs a newly trained `my_model` directory.

### Step 3: Run Inference
Restart either `main.py` or the `api:app` server. The application will dynamically read the updated directory names from the `data/` folder and apply them as your new translation classes!

---
*Created with ❤️ to bridge communication gaps.*
