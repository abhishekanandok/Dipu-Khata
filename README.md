# GittiBalu Depo / गिट्टी बालू डिपो

An Android app that runs a building-materials shop from one phone: customer khata (credit ledger), bills, stock, deliveries, expenses and profit. It works without internet, needs no login or server, and shows every screen in Hindi or English.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/setup-welcome.webp" width="200" alt="First screen"><br>First screen</td>
<td align="center" width="25%"><img src="docs/screenshots/home.webp" width="200" alt="Home"><br>Home</td>
<td align="center" width="25%"><img src="docs/screenshots/customer.webp" width="200" alt="Customer khata"><br>Customer khata</td>
<td align="center" width="25%"><img src="docs/screenshots/hindi-more.webp" width="200" alt="In Hindi"><br>In Hindi</td>
</tr></table>

All screenshots use made-up shops, people and numbers.

## What it does

| | |
| --- | --- |
| **Khata** | Each customer's balance, with every bill and payment that led to it |
| **Bills** | Cash, UPI, credit or a mix; share on WhatsApp, as a PDF, or print |
| **Payment QR** | Shows the shop's UPI QR with the exact amount to pay |
| **Stock** | Goes up with purchases and down with sales; warns when low |
| **Estimates** | Give a price first, turn it into a bill later |
| **Deliveries** | Challans with driver, vehicle and address |
| **Accounts** | Daily cash book, expenses, dues by age, and profit reports |
| **App lock** | PIN and fingerprint, on opening and after a minute away |

## A tour of the app

### First setup

Choose a language, enter the shop's details, tap what you sell, and set a PIN. This happens once. The PIN is optional.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/setup-welcome.webp" width="200" alt="Choose a language"><br>Choose a language</td>
<td align="center" width="25%"><img src="docs/screenshots/setup-shop.webp" width="200" alt="Shop details"><br>Shop details</td>
<td align="center" width="25%"><img src="docs/screenshots/setup-materials.webp" width="200" alt="What you sell"><br>What you sell</td>
<td align="center" width="25%"><img src="docs/screenshots/setup-pin.webp" width="200" alt="Set a PIN"><br>Set a PIN</td>
</tr></table>

### Home

The yard shows your heaps of stock, and the top shows how much customers owe you. Below are quick buttons, today's sales and money received, a chart of the week, and the latest entries.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/home.webp" width="200" alt="Home"><br>Home</td>
<td align="center" width="25%"><img src="docs/screenshots/home-more.webp" width="200" alt="Today, the week and latest entries"><br>Today, the week and latest entries</td>
</tr></table>

### Bills

Pick a customer, add materials, and enter how much was paid. Anything unpaid goes to the customer's khata. A saved bill can be sent on WhatsApp, shared as a PDF or printed. Cancelling a bill reverses it in the khata and keeps the record.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/sales.webp" width="200" alt="All bills"><br>All bills</td>
<td align="center" width="25%"><img src="docs/screenshots/new-bill.webp" width="200" alt="New bill"><br>New bill</td>
<td align="center" width="25%"><img src="docs/screenshots/bill.webp" width="200" alt="A bill"><br>A bill</td>
<td align="center" width="25%"><img src="docs/screenshots/bill-actions.webp" width="200" alt="Send, print or cancel"><br>Send, print or cancel</td>
</tr></table>

### Estimates

Give a customer a price without touching stock or khata. When they agree, turn it into a bill.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/estimates.webp" width="200" alt="All estimates"><br>All estimates</td>
<td align="center" width="25%"><img src="docs/screenshots/new-estimate.webp" width="200" alt="New estimate"><br>New estimate</td>
<td align="center" width="25%"><img src="docs/screenshots/estimate.webp" width="200" alt="An estimate"><br>An estimate</td>
</tr></table>

### Customer khata

Every customer has a running balance. Add the amount from your old khata book when you add the customer. Entries are never edited or deleted: a mistake is fixed with a new entry, so the history always adds up.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/khata.webp" width="200" alt="All customers"><br>All customers</td>
<td align="center" width="25%"><img src="docs/screenshots/customer.webp" width="200" alt="One customer"><br>One customer</td>
<td align="center" width="25%"><img src="docs/screenshots/add-customer.webp" width="200" alt="Add a customer"><br>Add a customer</td>
<td align="center" width="25%"><img src="docs/screenshots/khata-correction.webp" width="200" alt="Correct a khata"><br>Correct a khata</td>
</tr></table>

### Payments and UPI QR

Record cash, UPI, bank or cheque payments. Save the shop's UPI ID once in **More > Shop details**, and the app shows a QR on the counter page, on UPI payments, on unpaid bills and on printed bills. The customer scans it with any UPI app.

The app cannot see your bank account. Check that the money has arrived before saving the payment.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/receive-payment.webp" width="200" alt="Receive a payment"><br>Receive a payment</td>
<td align="center" width="25%"><img src="docs/screenshots/shop-qr.webp" width="200" alt="Shop QR"><br>Shop QR</td>
</tr></table>

### Stock

See what is in the yard, what it is worth and what is running low. Purchases add stock, sales take it out, and damage or counting differences are entered as corrections. Every change stays in the stock history.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/stock.webp" width="200" alt="Materials"><br>Materials</td>
<td align="center" width="25%"><img src="docs/screenshots/stock-history.webp" width="200" alt="Stock history"><br>Stock history</td>
<td align="center" width="25%"><img src="docs/screenshots/material.webp" width="200" alt="One material"><br>One material</td>
<td align="center" width="25%"><img src="docs/screenshots/add-material.webp" width="200" alt="Add a material"><br>Add a material</td>
</tr></table>

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/purchase.webp" width="200" alt="Stock purchase"><br>Stock purchase</td>
<td align="center" width="25%"><img src="docs/screenshots/correct-stock.webp" width="200" alt="Correct stock"><br>Correct stock</td>
<td align="center" width="25%"><img src="docs/screenshots/opening-stock.webp" width="200" alt="Opening stock"><br>Opening stock</td>
</tr></table>

### Deliveries

Make a challan from a bill, choose a vehicle and driver, and mark it delivered.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/challans.webp" width="200" alt="All challans"><br>All challans</td>
<td align="center" width="25%"><img src="docs/screenshots/new-challan.webp" width="200" alt="New challan"><br>New challan</td>
<td align="center" width="25%"><img src="docs/screenshots/challan.webp" width="200" alt="A challan"><br>A challan</td>
<td align="center" width="25%"><img src="docs/screenshots/vehicles.webp" width="200" alt="Vehicles and drivers"><br>Vehicles and drivers</td>
</tr></table>

### Cash book and expenses

The cash book lists money in and out for any day, with cash and UPI kept apart. "Money to collect" sorts dues by how old they are.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/cash-book.webp" width="200" alt="Daily cash book"><br>Daily cash book</td>
<td align="center" width="25%"><img src="docs/screenshots/money-to-collect.webp" width="200" alt="Money to collect"><br>Money to collect</td>
<td align="center" width="25%"><img src="docs/screenshots/expenses.webp" width="200" alt="Daily expenses"><br>Daily expenses</td>
<td align="center" width="25%"><img src="docs/screenshots/add-expense.webp" width="200" alt="Add an expense"><br>Add an expense</td>
</tr></table>

### Reports

Profit, sales, cash flow and stock value, for today, 7 days, this month or all time.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/report-profit.webp" width="200" alt="Profit"><br>Profit</td>
<td align="center" width="25%"><img src="docs/screenshots/report-sales.webp" width="200" alt="Sales"><br>Sales</td>
<td align="center" width="25%"><img src="docs/screenshots/report-cash-flow.webp" width="200" alt="Cash flow"><br>Cash flow</td>
<td align="center" width="25%"><img src="docs/screenshots/report-stock-value.webp" width="200" alt="Stock value"><br>Stock value</td>
</tr></table>

### More and settings

Everything else is under **More**, including shop details, language and app lock.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/more.webp" width="200" alt="More"><br>More</td>
<td align="center" width="25%"><img src="docs/screenshots/shop-details.webp" width="200" alt="Shop details"><br>Shop details</td>
<td align="center" width="25%"><img src="docs/screenshots/app-lock.webp" width="200" alt="App lock"><br>App lock</td>
</tr></table>

### In Hindi

Change the language at any time in **More > Shop details**. Printed bills show both languages.

<table><tr>
<td align="center" width="25%"><img src="docs/screenshots/hindi-more.webp" width="200" alt="और"><br>और</td>
<td align="center" width="25%"><img src="docs/screenshots/hindi-cash-book.webp" width="200" alt="रोकड़ बही"><br>रोकड़ बही</td>
<td align="center" width="25%"><img src="docs/screenshots/hindi-stock.webp" width="200" alt="स्टॉक"><br>स्टॉक</td>
</tr></table>

## Before you rely on it

- **There is no backup yet.** All data is on the phone. If the phone is lost or the app is uninstalled, the data is gone. Backup to Google Sheets is planned.
- **A forgotten PIN cannot be reset.** The only way in is to clear the app's data, which erases the khata.
- **One phone per shop.** Two phones do not share data.

## For developers

Everything is in `mobile/`: Expo SDK 58, React Native, TypeScript, Expo Router, TanStack Query, Zustand and SQLite.

### Run it

You need Node.js 24, JDK 17 or newer, the Android SDK, and a phone with USB debugging on. Expo Go does not work, because the app uses native modules.

```bash
cd mobile
npm install
npm run android     # build, install and start a debug build
npm test            # business rules, no phone needed
npm run typecheck
```

### Build an APK to share

```bash
cd mobile
npx expo prebuild -p android
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
```

The APK is saved in `mobile/android/app/build/outputs/apk/release/`. It runs on Android 7 or newer. It is signed with a debug key, so set up your own signing key before giving it to real users: changing the key later means uninstalling the app, which erases its data.

### How it fits together

```
app/ screens  ->  services/api.ts  ->  domain/ rules  ->  database/ (SQLite)
```

| Folder | What is in it |
| --- | --- |
| `app/` | Screens; each file is a page |
| `components/` | Shared interface parts, the glass theme and the yard pictures |
| `domain/` | Business rules and printed documents, with no phone code, so they run in tests |
| `database/` | Tables, upgrades and transactions |
| `i18n/` | English and Hindi wording |
| `tests/` | Tests for money, stock and translations |

Money is stored as whole paise. Each save is one transaction, so it either finishes completely or changes nothing. [CLAUDE.md](CLAUDE.md) has the detailed rules for changing the code.
