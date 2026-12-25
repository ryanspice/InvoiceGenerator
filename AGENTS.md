# For agents

- To make an invoice, write a JSON file like the ones in `examples/` and run `node cli.js <file>`. Do not redraw invoices elsewhere.
- The owner's details come from `my-details.json`, which git ignores. If it is missing, ask the owner. Never put real details in the code, the examples or the tests: this repo is public.
- Read the printed totals and look at the PDF before handing it over. Never send an invoice without the owner's okay.
- Ask when the amount, bill-to, invoice number or tax treatment is unclear. Number invoices per client: 1, 2, 3.
- Keep client files out of this repo. `invoices/` is git-ignored.
- Layout and math live in `src/lib/invoice/invoice.js` and `src/lib/invoice/invoice.css`. The editor and the command both use them, so change them there only. `invoice.js` must stay plain JavaScript with no dependencies.
- Templates people saved in older versions must keep opening. `upgrade()` in `src/lib/invoice/storage.ts` and `invoice()` handle the old shapes.
- This repo is only the invoice generator. The résumé builder that used to share its folder is a separate project.
- Run `npm test`, `npm run check` and `npm run lint` after any change.

## SvelteKit version exception (2026-12-23)

This app stays on SvelteKit 2.70.4 with adapter-static 3.0.11. SvelteKit 3 needs Vite 8, TypeScript 6 and new major versions of the Svelte plugin and the adapter. That move has not been tried and was kept out of the merge. Owner: Ryan. Next step: upgrade on its own branch, then pass every check below plus a browser test with an old saved template.
