# Invoice Generator

One invoice layout, two ways to use it: a command for agents and a web editor for people.

## Add your details first

Copy `examples/my-details.json` to `my-details.json` in this folder and fill it in. The command and the editor both read it. Git ignores it, so your address and tax number stay on your computer. Do this once on each computer.

It can hold any part of an invoice, such as `brand`, `texts` or `tax`, to use on every invoice that doesn't say otherwise. Payment instructions are made from your email and company name unless you add `texts.payment`.

## Make an invoice from the command line

Needs Node 20+ and Edge or Chrome. No install step.

    node cli.js examples/deposit.json --out invoices

This writes an HTML file and a PDF, and prints the totals as JSON. If anything is missing it prints the reasons and exits with code 1. Add `--name "File name"` to rename the files, `--no-pdf` to skip the PDF, or `--details other.json` to use another company's details. It also accepts a JSON file downloaded from the editor.

Copy a file from `examples/` and change what you need.

- `items`: `description`, `qty`, `rate`. Rows can also have a `type`: `title`, `note` or `subtotal` (with `label`), `discount` (with `label` and `amount`), or `divider`. `hidden: true` leaves a row out of the invoice and the total.
- `tax.enabled`: adds tax and shows the HST number. It is off unless you turn it on. `tax.rate` is 13 and `tax.label` is `HST/GST` unless changed.
- A `discount` row comes off before tax. `credits` come off after tax, such as a deposit already paid.
- `texts.notes`: a short note under the payment box
- `brand`: `company`, `subtitle`, `markText`, `logoData`, `footerLogoData`

## Web editor

    bun install
    bun run dev

Your details appear only while you run the editor this way. A copy built with `bun run build` starts blank, so it is safe to publish.

Edit the invoice, or use Load JSON to open a file as a new template. Print / PDF opens the browser's print window, where you can save a PDF. A yellow bar lists anything unfinished.

Templates and their history are saved in your browser, or in a folder you connect. Templates saved by the older versions still open.

## Checks

Tests need Node 22.18 or newer.

    npm test
    npm run check
    npm run lint
    npm run build
