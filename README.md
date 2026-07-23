# 🎮 Steam Release Analytics — Interactive Data Visualization Dashboard

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Domain: Entertainment](https://img.shields.io/badge/Domain-Entertainment-purple.svg)]()
[![Course: TEB3133/TFB3133](https://img.shields.io/badge/Course-TEB3133%2FTFB3133-cyan.svg)]()
[![Stack: D3.js v7](https://img.shields.io/badge/D3.js-v7-orange.svg)]()

> **TEB3133 / TFB3133 — Data Visualization Project (Group 5)**  
> An accessible, user-centered interactive dashboard designed to analyze 125,000+ Steam storefront titles across release trends, pricing models, review sentiment, and genre dynamics from 2000 to 2026.

---

## 🚀 How to Run This Project Properly (Quick Start)

> [!IMPORTANT]
> **DO NOT double-click `index.html` to open it directly in your browser.**  
> Browsers restrict local web pages opened via `file://` from fetching local JSON files (`games_clean.json`) due to Cross-Origin Resource Sharing (CORS) security policies. **You MUST run a local HTTP web server.**

### Step 1: Open Terminal / Command Prompt
Navigate to the root directory of this repository:
```bash
cd "/path/to/DV Dashboard"
```

### Step 2: Start a Local HTTP Web Server
Choose **ANY ONE** of the following simple methods:

#### 🐍 Method 1: Python 3 (Recommended — Built-in on macOS/Linux/WSL)
Run the following command in your terminal:
```bash
python3 -m http.server 8000
```
*(If on Windows with Python installed, use `python -m http.server 8000`)*

#### ⚡ Method 2: VS Code "Live Server" Extension (GUI Method)
1. Open the project folder in **VS Code**.
2. Install the **Live Server** extension by Rita Wickramasinghe if not already installed.
3. Right-click on [index.html](file:///Users/hanisofia/Desktop/DV%20Dashboard/index.html) in the file explorer sidebar.
4. Select **"Open with Live Server"**.

#### 🟢 Method 3: Node.js / `npx`
If you have Node.js installed, run:
```bash
npx serve .
```
or
```bash
npx http-server -p 8000
```

#### 🐘 Method 4: PHP Built-in Server
If PHP is installed on your machine:
```bash
php -S localhost:8000
```

### Step 3: Open in Browser
Once your chosen server is running, open your web browser (Chrome, Safari, Firefox, Edge) and go to:
👉 **[http://localhost:8000](http://localhost:8000)**

---

## 📋 Table of Contents
1. [How to Run This Project Properly](#-how-to-run-this-project-properly-quick-start)
2. [Overview](#-overview)
3. [User-Centered Design (UCD) Triad](#-user-centered-design-ucd-triad)
4. [Key Dashboard Features](#-key-dashboard-features)
5. [Interactive Visualizations](#-interactive-visualizations)
6. [Project Architecture & Tech Stack](#-project-architecture--tech-stack)
7. [Repository Structure](#-repository-structure)
8. [Data Pipeline & Schema](#-data-pipeline--schema)
9. [Troubleshooting Guide](#-troubleshooting-guide)
10. [License & Credits](#-license--credits)

---

## 🎯 Overview

**Steam Release Analytics** is a web-based data visualization platform tailored for exploring game release metadata on Valve's Steam store. Built with vanilla web technologies and **D3.js v7**, the application aggregates metrics across **125,849 titles** to provide actionable market intelligence, historical trend analysis, and inclusive access for diverse user demographics.

---

## 👥 User-Centered Design (UCD) Triad

The application incorporates a tailored tri-mode view system designed specifically to accommodate distinct target user profiles:

```
                            ┌─────────────────────────────────┐
                            │    User-Centered View Switch    │
                            └────────────────┬────────────────┘
                                             │
      ┌──────────────────────────────────────┼──────────────────────────────────────┐
      ▼                                      ▼                                      ▼
🧒 Explorer View                       📊 Analyst View                        🔎 Comfort View
(Early Childhood)                      (Adult / Data Analysts)                (Elderly / Accessibility)
• Text-free icon navigation            • Full interactive dashboard           • High-contrast typography & 1.25x scale
• High-res cover art cards             • Live reactive KPI strip              • 2px high-visibility borders
• 5-star rating visualizers            • 5 linked D3.js charts                • Simplified 1-column layout
• Single-screen menu structure         • Searchable/sortable data table       • Glare-sensitivity light/dark mode switch
```

* **🧒 Explorer View (Child Mode):** Designed for early childhood users. Navigation relies on visual emojis and game cover art without requiring heavy text reading. Review percentages are converted into intuitive star ratings.
* **📊 Analyst View (Adult / Power User Mode):** The full analytical experience featuring interactive filtering, cross-chart selection, drill-downs, dynamic KPI strips, parallel coordinates, scatter plots, and game metadata tables.
* **🔎 Comfort View (Elderly / Accessibility Mode):** Optimized for low vision and cognitive ease. Features larger text scales (`1.25x`), enhanced high-contrast borders, simplified single-column panel alignment, reduced filter options, and glare-reduction dark/light theme options.

---

## ✨ Key Dashboard Features

* **⚡ Real-Time Cross-Filtering:** Selecting a genre chip, clicking a bar chart, or picking a heatmap cell instantaneously updates all visible charts, metrics, and data tables.
* **🎛️ Dual-Handle Filter Sidebar:** Smooth range controls for release year selection (`2010–2026`), maximum price cap adjustments (`$0–$70+`), and interactive genre toggles.
* **☀️ Glare-Sensitivity Theme Toggle:** Seamless switching between deep slate dark mode and a light mode tuned for high readability and reduced eye strain.
* **🔍 Search & Sort Inspector Table:** Search game titles or developers, sort by review percentage, price, or recommendations, and view detailed metadata (Metacritic score, estimated owners, average playtime, platform support).
* **📅 Project Milestone Timeline:** A visual track mapping project development phases across recent months.

---

## 📊 Interactive Visualizations

1. **Releases & Pricing Over Time (Dual Axis):** Monotone trend line depicting annual title release volumes paired with bar charts detailing historical average pricing.
2. **Titles by Genre (Bar Chart):** Categorical distribution of title counts across top Steam genres with direct cross-filtering interaction.
3. **Price vs. Review Score (Zoom & Pan Scatter Plot):** D3 zoom/pan enabled 2D plot mapping title price against positive review percentage, with bubble size proportional to estimated recommendation count.
4. **Genre × Year Release Volume Heatmap:** Matrix visualization highlighting genre booms (e.g., Casual/Indie surges after 2020) using quantized color scales with table drill-down links.
5. **Genre Profile Comparison (Parallel Coordinates Plot):** Multi-attribute line trace connecting five key normalized metrics (*Avg Price, Review %, Metacritic, Avg Playtime, Est. Owners*) across genres.

---

## 🛠️ Project Architecture & Tech Stack

* **Frontend Engine:** HTML5, Vanilla JavaScript (ES6+), Vanilla CSS3 (CSS Custom Properties design token system, Flexbox, CSS Grid, Glassmorphism).
* **Data Visualization:** [D3.js v7](file:///Users/hanisofia/Desktop/DV%20Dashboard/d3.min.js) (packaged locally for offline reliability).
* **Typography:** Space Grotesk (Display Headings), Inter (Body UI), JetBrains Mono (Data Metrics).
* **Assets & Media:** Curated Steam CDN cover artwork metadata (`covers.js`).

---

## 📁 Repository Structure

```
.
├── index.html        # Main HTML application markup & view containers
├── style.css         # Custom design system tokens, themes, layout & responsive styles
├── app.js            # Core dashboard logic, D3 render functions & data processing
├── covers.js         # Curated cover-art thumbnails metadata for Explorer view
├── d3.min.js         # Local D3.js v7 library bundle
├── games_clean.json  # Pre-processed Steam dataset (125,849 game records)
├── LICENSE           # MIT License
└── README.md         # Comprehensive project documentation
```

---

## 💾 Data Pipeline & Schema

The underlying dataset `games_clean.json` is derived and aggregated from Steam storefront metadata spanning 2000–2026. Each game record conforms to the following schema:

| Attribute | Type | Description |
| :--- | :--- | :--- |
| `appid` | `number` | Unique Steam application ID |
| `name` | `string` | Title of the game |
| `year` | `number` | Release year |
| `primary_genre` | `string` | Primary categorized genre |
| `price` | `number` | Base storefront price (USD) |
| `review_pct` | `number` | Calculated percentage of positive user reviews |
| `recommendations`| `number` | Total recommendation count |
| `owners_mid` | `number` | Estimated mid-range owner count |
| `avg_playtime` | `number` | Average playtime in minutes |
| `platforms` | `string[]` | Supported operating systems (`Windows`, `Mac`, `Linux`) |
| `developer` | `string` | Game developer / studio name |

---

## 🔧 Troubleshooting Guide

| Issue / Symptom | Root Cause | Solution |
| :--- | :--- | :--- |
| **"Couldn't load `games_clean.json`" screen appears** | You opened `index.html` directly via `file://` instead of an HTTP server. | Follow [Step 2](#step-2-start-a-local-http-web-server) to launch a local server (`python3 -m http.server 8000`). |
| **`Address already in use` error in terminal** | Port `8000` is being used by another application. | Specify a different port, e.g., `python3 -m http.server 8080`, then visit `http://localhost:8080`. |
| **Blank charts or broken layout** | `d3.min.js` or `style.css` failed to load. | Ensure `d3.min.js`, `style.css`, `covers.js`, and `app.js` remain in the same root folder as `index.html`. |

---

## 📄 License & Credits

Distributed under the MIT License. See [LICENSE](file:///Users/hanisofia/Desktop/DV%20Dashboard/LICENSE) for details.

Developed by **Group 5** for **TEB3133 / TFB3133 Data Visualization**.  
Copyright © 2026 [hanisofia04](https://github.com/hanisofia04).
