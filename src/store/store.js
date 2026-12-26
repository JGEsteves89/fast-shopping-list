import { create } from 'zustand';

import api from '../api/firebase.js';
import * as core from '../core/list.mjs';
import strings from '../strings.js';

const prepare = (data) => {
    const today = core.todayStr();
    const itemsList = data.itemsList.map((i) => ({
        ...i,
        searchable: core.normalizeString(i.name),
        stock: core.trendStats(i.id, data.shoppingHistory, today).expectedStock,
        avgWeek: core.trendStats(i.id, data.shoppingHistory, today).avgWeek,
    }));
    return { itemsList, shoppingList: core.listView(data), shoppingHistory: data.shoppingHistory };
};

// Only the stored fields are written back (no computed stock / section copies).
const raw = (state) => ({
    itemsList: state.itemsList.map(({ stock, avgWeek, ...i }) => i),
    shoppingList: state.shoppingList.map(({ section, ...s }) => s),
    shoppingHistory: state.shoppingHistory,
});

let snackId = 0;

const useStore = create((set, get) => ({
    loading: true,
    connected: true,
    itemsList: [],
    shoppingList: [],
    shoppingHistory: [],
    snackbar: null, // { id, message, undo }
    pendingHighlight: [], // entries added while the add sheet is open
    highlight: [], // entries to flash on the list
    // Live: the list refreshes by itself when anyone changes it.
    fetch: () => {
        if (get().unsubscribe) return;
        const unsubscribe = api.subscribe((data) => set({ ...prepare(data), loading: false }));
        api.onConnection((connected) => set({ connected }));
        set({ unsubscribe });
    },
    notify: (message, undo) => set({ snackbar: { id: ++snackId, message, undo } }),
    closeSnackbar: () => set({ snackbar: null }),
    mutate: (change) => {
        set(prepare(change(raw(get())))); // show it at once
        return api.mutate(change).catch((e) => {
            console.error(e);
            get().notify(strings.saveError);
        });
    },
    // Adds from the add sheet. Says what happened and remembers the new rows to flash later.
    addFromSheet: (text) => {
        const names = core.splitNames(text);
        if (!names.length) return;
        const keys = names.map(core.normalizeString);
        const open = (state) => state.shoppingList.filter((s) => !s.bought);
        const had = new Map(open(get()).map((s) => [core.normalizeString(s.name), s]));
        // A name that is already on the list gets +1; the others are added.
        const again = names.filter((n, i) => had.has(keys[i]));
        const fresh = names.filter((n, i) => !had.has(keys[i]));
        for (const n of again) get().mutate((d) => core.changeQty(d, had.get(core.normalizeString(n)).id, 1));
        if (fresh.length) get().mutate((d) => core.addItems(d, fresh.join(', ')));
        const after = get().shoppingList;
        const ids = keys.map((k) => after.find((s) => core.normalizeString(s.name) === k)?.id).filter(Boolean);
        set({ pendingHighlight: [...get().pendingHighlight, ...ids] });
        if (again.length === 1 && !fresh.length) {
            const e = after.find((s) => core.normalizeString(s.name) === core.normalizeString(again[0]));
            get().notify(strings.nowQty(e.name, e.qty));
        } else {
            get().notify(strings.added(names.join(', ')));
        }
    },
    flushHighlight: () => {
        const ids = get().pendingHighlight;
        if (ids.length) set({ highlight: ids, pendingHighlight: [] });
    },
    clearHighlight: () => set({ highlight: [] }),
    addShoppingItem: (itemName) => itemName && get().mutate((d) => core.addItems(d, itemName)),
    addSeveralShoppingItem: (itemNames) => itemNames && get().mutate((d) => core.addItems(d, itemNames)),
    changeItemName: (itemId, name) => get().mutate((d) => core.renameItem(d, itemId, name)),
    setItemBought: (id, bought) => get().mutate((d) => core.setBought(d, id, bought)),
    addShoppingItemQuantity: (id, qty) => get().mutate((d) => core.changeQty(d, id, qty)),
    moveShoppingItem: (id, direction) => get().mutate((d) => core.moveItem(d, id, direction)),
    placeShoppingItem: (id, section, beforeId) => get().mutate((d) => core.placeItem(d, id, section, beforeId)),
    // Removes entries and offers "Desfazer" for a few seconds.
    removeEntries: (entries, message) => {
        const ids = new Set(entries.map((e) => e.id));
        const saved = entries.map(({ section, ...e }) => e);
        get().mutate((d) => ({ ...d, shoppingList: d.shoppingList.filter((s) => !ids.has(s.id)) }));
        get().notify(message, () => get().mutate((d) => core.restoreEntries(d, saved)));
    },
    deleteShoppingItem: (id) => {
        const e = get().shoppingList.find((s) => s.id === id);
        if (e) get().removeEntries([e], strings.removedOne(e.name));
    },
    clearBought: () => {
        const gone = get().shoppingList.filter((s) => s.bought);
        if (gone.length) get().removeEntries(gone, strings.removedMany(gone.length));
    },
    clearList: () => {
        const gone = get().shoppingList;
        if (gone.length) get().removeEntries(gone, strings.removedMany(gone.length));
    },
    getTrendStats: (itemId) => core.trendStats(itemId, get().shoppingHistory),
}));

export default useStore;
