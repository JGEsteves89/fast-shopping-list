# Fast shopping list

[![pages-build-deployment](https://github.com/JGEsteves89/fast-shopping-list/actions/workflows/pages/pages-build-deployment/badge.svg?branch=gh-pages)](https://github.com/JGEsteves89/fast-shopping-list/actions/workflows/pages/pages-build-deployment)

[LIVE](https://jgesteves89.github.io/fast-shopping-list/).

# TODO

-   [x] -   Create list of shopping items
-   [x] -   Show list of shopping items
-   [x] -   Increase quantity of shopping item
-   [x] -   Remove shopping item
-   [x] -   Add shopping item and quantity view
-   [x] -   Edit shopping item (reuse add shopping view)
-   [x] -   Design structure data to retrieve information from the server
-   [x] -   Design CRUD server action for shopping item
-   [x] -   Add shopping history
-   [x] -   Design CRUD server action for shopping history
-   [x] -   Add shopping item to list
-   [x] -   Provide suggestion when adding shopping list
-   [x] -   Provide suggestion when adding shopping list based on the shopping history
-   [x] -   Automatically order items based on the order of being bought
-   [x] -   Remove verbose debug
-   [x] -   Allow to add several items like: cheese ham potatoes
-   [x] -   Migrate server
-   [x] -   Hide server configuration
-   [x] -   Add loading state queue
-   [x] -   Publish in github
-   [x] -   Improve mark item as bought and edit options
-   [x] -   Create a new view and the specific router
-   [x] -   Create a view with the shopping trends and stock
-   [x] -   Change view icons
-   [x] -   Add a clear list button
-   [ ] -   Update hamburger menu with the possible views.
-   [ ] -   Check bug where bought items are not stored

## UX review (20 Dec 2026)

All 25 items of `IMPROVEMENTS.md` are built. All texts are in `src/strings.js` (pt-PT).
To test the web app on a copy of the list (never the real one), build with `REACT_APP_DB_PATH=<copy name>`
(the real list is the default `api`), and use `FSL_PATH=<copy name>` for the CLI.

## Terminal tool (CLI) and MCP server

Needs a `.env` file in the repo root with the same `REACT_APP_*` Firebase settings as the web app build.

```bash
node tools/fsl.mjs list               # the list, in store order
node tools/fsl.mjs add "Leite, Ovos"  # add items
node tools/fsl.mjs bought Leite       # tick (unbought to untick)
node tools/fsl.mjs remove Leite       # remove from the list
node tools/fsl.mjs suggest            # items probably running out
node tools/fsl.mjs watch              # live view
node tools/fsl.mjs apply-route        # re-order all items from tools/lidl-route.json
```

MCP (tools: list_items, add_items, remove_item, set_bought, suggestions):

```bash
claude mcp add fast-shopping-list -- node /path/to/fast-shopping-list/tools/mcp.mjs
```

Store order: edit `tools/lidl-route.json` (sections in walking order, items inside each section), then run `apply-route`.
Logic tests: `npm run test:core`.
