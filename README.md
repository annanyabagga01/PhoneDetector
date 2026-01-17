# 📱 AI Phone Detector Pro

A professional, real-time object detection web application powered by **TensorFlow.js** and the **COCO-SSD** model. This tool monitors your webcam feed and instantly triggers a visual warning when a mobile phone is detected in the frame.

![AI Phone Detector](https://img.shields.io/badge/AI-Object--Detection-blueviolet?style=for-the-badge&logo=tensorflow)
![JavaScript](https://img.shields.io/badge/Language-JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![License](https://img.shields.io/badge/License-ISC-green?style=for-the-badge)

## ✨ Features

- 🔍 **Real-time Detection**: High-speed object recognition using your browser's hardware acceleration.
- 🚨 **Instant Alerts**: Dynamic warning overlay that appears immediately when a phone enters the camera view.
- 🌊 **Modern UI**: Sleek, dark-themed interface built with the "Outfit" typography and glassmorphism elements.
- 📡 **Motion Analysis**: Integrated motion detection to ensure stable and responsive alerts.
- 🔒 **Privacy Focused**: All processing happens locally in your browser. No video data is ever sent to a server.

## 🛠️ Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (Custom Design System)
- **AI Engine**: [TensorFlow.js](https://www.tensorflow.org/js)
- **Model**: [COCO-SSD](https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd)
- **Fonts**: [Google Fonts - Outfit](https://fonts.google.com/specimen/Outfit)

## 🚀 Getting Started

To run this project locally, follow these simple steps:

### Prerequisites

- A modern web browser (Chrome, Edge, or Firefox recommended).
- A working webcam.
- [Node.js](https://nodejs.org/) (optional, for running a local server).

### Installation & Running

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd camera-phone-detector
   ```

2. **Run with NPM**:
   ```bash
   npm start
   ```
   *This will start a local Python server on port 3000.*

3. **Alternative (Live Server)**:
   If you use VS Code, you can simply right-click `index.html` and select **"Open with Live Server"**.

## 📖 How to Use

1. **Camera Access**: Click the **"Start Camera"** button and grant the browser permission to access your webcam.
2. **Model Loading**: Wait a few seconds for the COCO-SSD model (approx. 5-10MB) to load. The status badge will update when ready.
3. **Detection**: Point your camera towards a mobile phone. The system will outline the device and display a "PHONE DETECTED!" warning.

## 🛠️ Development

- `index.html`: Structure and SEO metadata.
- `style.css`: Custom CSS variables, animations, and responsive layout.
- `script.js`: Webcam handling, TensorFlow model initialization, and detection logic.

## 📄 License

This project is licensed under the ISC License.

---
*Built with ❤️ for Security and AI enthusiasts.*
