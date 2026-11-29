![Stockroom inventory and order management](docs/stockroom-cover.jpg)

# Stockroom

Stockroom is a full-stack inventory dashboard for a small shop. A shopkeeper can receive a shipment, reserve items for an order, and find the products that need restocking. The browser interface talks directly to a Python API, and SQLite keeps the catalog and orders between sessions.

**Stack** · Python · FastAPI · SQLAlchemy · SQLite · JavaScript ES modules · HTML · CSS · pytest

## Run on Windows

Install Python 3.11 or newer. Extract the ZIP into a fresh folder, then open **the folder containing `start.py`, `Run-Stockroom.cmd`, and `requirements.txt`** in VS Code. The ZIP has these files at its root.

**Quick start:** double-click **Run-Stockroom.cmd**. It creates a virtual environment in this folder, installs the requirements, and starts the server. The first installation requires an internet connection. Keep the terminal open while using the app.

**From the VS Code PowerShell terminal**, the equivalent commands are:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe start.py
```

Open the [dashboard](http://127.0.0.1:8010/) or explore the [interactive API documentation](http://127.0.0.1:8010/docs). Press **Ctrl+C** in the terminal to stop. For your next session, run only the last command.

If `py` is unavailable, use `python -m venv .venv` for the first command. If the terminal cannot find `requirements.txt`, run `Get-ChildItem` and verify that both it and `start.py` are visible. If a different app is using port 8010, run `.\.venv\Scripts\python.exe start.py --port 8011` and open the address printed in the terminal.

### macOS or Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python start.py
```

### First-run data

A fresh run starts with nine sample products and fourteen example orders dated across the previous two weeks. With a fresh database, pass `--empty` to start with an empty catalog. Later launches reuse the same database. To use inventory from the original project, copy its **inventory.db** into this folder before the first launch. Keep your original file as a backup. An optional `.env` file can set `DATABASE_URL`. See `.env.example`.

## What you can do

| Screen | Workflow |
|---|---|
| Overview | See inventory value in rupees, catalog size, available units, and pending orders. Switch between 7 and 14 days of order activity. Select a low-stock item to receive more units. |
| Products | Search by name or SKU, filter by stock status, create items, and open a product to edit its details, adjust stock, or delete an unused item. |
| Orders | Create multi-item orders and see their total before saving. Inspect individual orders and process the oldest pending order. |
| Reorder watch | Review products at or below their thresholds in ascending stock order. Receive new stock directly from the list. |

The app includes a compact navigation menu on narrow screens, keyboard-accessible dialogs and chart points, text labels for stock status, and inline validation. The sample catalog uses bundled product images. New SKUs get a neutral package icon.

## A two-minute interview demo

1. Open **Products** and search for `PEN-001`. The seeded gel pen has 6 units and a reorder level of 10.
2. Open **Reorder watch**, choose **Restock** for the pen, and receive **10 units**. Its balance becomes 16 and the alert clears.
3. Open **Orders → New order** and reserve **7 gel pens**. The total is **₹245** at the seeded price of ₹35 each. The balance drops to 9 and the pen returns to the reorder list.
4. Choose **Process next order**. Stockroom completes the oldest pending order. Its stock was already reserved when it was created, so the balance stays at 9.
5. Refresh the page or restart the app. The order and stock balance persist.

## How it works

| Part | Files | Responsibility |
|---|---|---|
| Browser | `app/static/index.html`, `style.css` | Layout, responsive navigation, tables, and dialogs. |
| UI logic | `app/static/app.js`, `ui.js`, `views.js`, `forms.js` | Send JSON requests, render the API responses, show validation feedback, and group ordered units by day for the chart. |
| HTTP API | `app/main.py`, `app/routers/`, `app/schemas.py` | Serve the frontend, validate requests, and expose product, stock, order, and summary operations. |
| Order reservation | `app/services/inventory.py` | Combine repeated product IDs, check every requested balance, subtract stock, and save the order in one transaction. |
| Persistence | `app/database.py`, `app/models.py` | Store products, orders, and order items. A SQLite writer lock serializes changes before balances are checked. |
| Data structures | `app/dsa/structures.py` | A dictionary indexes products by ID. A deque processes pending orders in arrival order. A min-heap ranks reorder alerts by available units. |

Order lines store the product name, SKU, and price at purchase time. Editing a catalog price preserves historical order totals. The API rejects orders that exceed available stock and protects products with order history from deletion.

### API reference

All routes below use `/api/v1`. The UI and API share one server, so running the project requires only Python.

| Method | Path | Operation |
|---|---|---|
| GET / POST | `/products` | List or create products |
| GET / PATCH / DELETE | `/products/{id}` | Read, update, or delete a product |
| POST | `/products/{id}/stock` | Apply a signed quantity change |
| GET | `/inventory/low-stock` | List reorder candidates |
| GET / POST | `/orders` | List orders or create an order and reserve stock |
| GET | `/orders/{id}` | Read an order and its lines |
| POST | `/orders/process-queue?max_orders=1` | Complete the oldest pending order |
| GET | `/dashboard/summary` | Get current inventory and queue totals |

## Tests

Run the suite from the project root.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

On macOS or Linux use `.venv/bin/python -m pytest -q`. Tests use isolated databases. They cover stock limits, duplicate order lines, FIFO processing, reorder priority, dashboard totals, frontend delivery, historical prices, and two simultaneous orders for the same last unit. A GitHub Actions workflow runs the suite on pushes and pull requests.

## Publish the source on GitHub

1. Sign in to GitHub and create an **empty repository** named `stockroom-inventory`. Leave the README, license, and .gitignore options unchecked because this project already supplies its project files.
2. Open the extracted project folder in VS Code. In the commands below, replace `YOUR-USERNAME` with your GitHub username. Git for Windows may prompt you to sign in during the first push.
3. Run:

```bash
git init -b main
git add .
git status --short
git commit -m "Build Stockroom full-stack inventory dashboard"
git remote add origin https://github.com/YOUR-USERNAME/stockroom-inventory.git
git push -u origin main
```

The repository's ignore rules exclude the virtual environment, local database, caches, and private `.env`. Check the staged filenames with `git status --short` before committing. If Git asks for your author identity, configure your chosen commit name and email for this repository, then repeat the commit.

Use the repository URL on your résumé. A suggested repository description is *Full-stack inventory dashboard with stock reservations, FIFO order processing, and reorder alerts, built with FastAPI and SQLite.* Suggested topics are `fastapi`, `python`, `sqlite`, `javascript`, and `inventory-management`.

The supplied launcher runs a local single-workspace portfolio demo. The GitHub repository shares the source code. A public live deployment would need a Python-capable host, durable storage, and access control for write operations.

[GitHub guide to publishing an existing local repository](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)

## Résumé wording

**Stockroom — Full-Stack Inventory Management** | Python, FastAPI, SQLite, JavaScript

- Built a responsive inventory dashboard that connects product management, stock adjustments, reorder alerts, and order processing to a REST API.
- Implemented transactional stock reservations and FIFO order processing, with automated tests for insufficient stock, concurrent orders, and historical pricing.

Practise the demo and trace one order from `forms.js` through the order router and reservation service before presenting the project.
