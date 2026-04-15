# A Centralized Water Incident Reporting and Response System for PrimeWater
## Revised Capstone Documentation

### CHAPTER I: INTRODUCTION

#### 1.1 Background of the Study
Water is one of the most critical resources... (unchanged)

#### 1.3 Objectives of the Study
The primary objective of this study is to develop a **PrimeWater Smart CSM**, a centralized incident reporting and response system.
Specific objectives include:
1.  **AI-Assisted Classification**: Using a Random Forest Classifier within a **FastAPI** backend to automatically categorize water incidents.
2.  **Duplicate Detection**: Implementing TF-IDF and Levenshtein distance algorithms to identify redundant reports.
1.  **AI classification and prioritization** of water incidents using Scikit-learn and heuristic modeling.
2.  **Interactive visualization** of reported incidents via Leaflet and OpenStreetMap.
3.  **Real-time administrative dashboard** for monitoring system status and incident life cycles.
4.  **Offline-First Data Synchronization**: Supports incident reporting in areas with poor internet through local IndexedDB queuing and automated synchronization protocols.
5.  **Emergency SMS Fallback**: Automated generation of emergency response messages when network connectivity is absent.
6.  **Progressive Web Application (PWA)** implementation for cross-platform accessibility.

---

### CHAPTER III: METHODOLOGY

#### 3.2 System Architecture
The system utilizes a **Decoupled Architecture** to ensure scalability and performance:
1.  **Frontend (React + Vite)**: A modern, responsive interface using TailwindCSS and Framer Motion for glassmorphism aesthetics.
2.  **Backend (FastAPI)**: A high-performance Python framework for machine learning processing and API routing.
3.  **Real-time Database (Supabase)**: Handles persistent storage, authentication, and real-time triggers.

#### 3.2 Hardware Requirements
| Category | Minimum Specification | Recommended Specification |
| :--- | :--- | :--- |
| **Processor** | Dual Core 2.0 GHz or higher | Core i3 / Ryzen 3 or higher |
| **Memory (RAM)** | 4 GB | 8 GB |
| **Graphics** | Integrated Graphics | Integrated Graphics |
| **Storage** | 20 GB available space | 100 GB SSD |
| **Mobile Device** | Android 8.0+ / iOS 14.0+ | Any modern smartphone with a modern browser |

#### 3.3 System Requirements Table
| Category | Software Name | Description / Purpose |
| :--- | :--- | :--- |
| **Programming Language** | Python 3.10+, JavaScript (ES6+) | Python is used for AI classification logic; JavaScript powers the interactive PWA. |
| **Web Framework** | **FastAPI** | High-performance framework used for the AI backend and API services. |
| **Frontend Framework** | **React 18.2 (with Vite)** | A Progressive Web App (PWA) built for mobile-native feel and offline access. |
| **Database & Auth** | **Supabase (PostgreSQL)** | Handles real-time data synchronization, secure authentication, and storage. |
| **AI/ML Framework** | **Scikit-learn 1.3** | Implements Random Forest models for classification and TF-IDF for deduplication. |
| **Mapping & Geolocation** | Leaflet.js, OpenStreetMap | Provides interactive geospatial visualization for incident tracking. |
| **Design Tools** | Figma, Draw.io | Used for architecting UX/UI mockups and system flowcharts. |
| **Development IDE** | Visual Studio Code | Primary coding IDE for both frontend and backend components. |
| **Version Control** | Git, GitHub | Manages source code versioning and collaborative tracking. |

#### 3.4 AI Classification and Scoring
*   **Intent Categorization**: The system classifies inputs into categories including Pipe Leakage, No Water Supply, Contaminated Water, Broken Water Meter, and Illegal Tapping.
*   **Severity Mapping**: Heuristic logic maps identified intents to priority levels to automate Service Level Agreement (SLA) monitoring.

---

### CHAPTER IV: SYSTEM FEATURES & IMPLEMENTATION

#### 4.1 Progressive Web App (PWA)
The system is fully installable as a mobile application, supporting offline access and push notifications via a service worker and `manifest.json`.

#### 4.2 Admin Command Center
Admins access a real-time dashboard with:
*   **Geospatial Visualization**: Leaflet-based maps showing incident clusters in Malaybalay City.
*   **Broadcast Advisory**: Mass SMS and web alert system for maintenance notifications.
*   **Audit Trail**: Persistent logging of all administrative actions via Supabase audit tables.
#### 4.3 System Delimitations
To maintain focus on the core objective of incident management, the following features are explicitly outside the scope of this implementation:
*   **Billing and Payments**: The system does not process water bills, late fees, or online payments.
*   **Customer Accounting**: Financial records and accounting ledgers are not maintained within this platform.
*   **Hardware Maintenance**: The system tracks repairs but does not include inventory management for physical hardware.
