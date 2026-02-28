# Assignment 1: In-Memory Order Management System

A lightweight, pure JavaScript Order Management System (OMS) built as part of the Software Developer technical assessment for **6sMarketers**.

## Features
- **CRUD Operations:** Add, Update, Delete, and View orders.
- **Data Persistence:** Managed in-memory using a central state.
- **Filtering:** Filter orders by status (e.g., Pending, Completed).
- **Sorting:** Sort orders chronologically by date.
- **Custom Utilities:**
  - **Custom `Promise.all`**: A manual implementation of the Promise.all logic.
  - **Debounce Function**: Custom implementation to optimize search/input actions.

## Tech Stack
- **HTML5:** Semantic structure.
- **CSS3:** Responsive UI layout.
- **JavaScript (ES6+):** Core logic, DOM manipulation, and state management.

## 📂 Project Structure
- `index.html`: The main user interface.
- `style.css`: Styles for the dashboard and order forms.
- `script.js`: Contains the OMS class, filtering logic, and custom JS utilities.

## ⚙️ How to Run
1. Clone this repository or download the source code.
2. Open `index.html` directly in any modern web browser (Chrome, Firefox, Edge).
3. (Optional) Use a "Live Server" extension for a better development experience.

## 💡 Key Implementations
### Custom Promise.all
I implemented a function that takes an array of promises and returns a single promise that resolves only when all input promises have resolved, or rejects if any promise fails.

### Debounce Function
To ensure performance, the filtering/search input uses a custom debounce function to limit the frequency of function execution during rapid typing.

## 📝 Usage
- **Add Order:** Fill out the form to create a new order entry.
- **Update Status:** Click on an order status to toggle or edit it.
- **Delete:** Remove an order from the list instantly.
- **Sort/Filter:** Use the toolbar to organize your view.
