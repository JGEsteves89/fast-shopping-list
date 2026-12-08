import { create } from 'zustand';

import api from '../api/firebase.js';
import * as core from '../core/list.mjs';

const prepare = (data) => {
    const today = core.todayStr();
    const itemsList = data.itemsList.map((i) => ({
        ...i,
        searchable: core.normalizeString(i.name),
        stock: core.trendStats(i.id, data.shoppingHistory, today).expectedStock,
    }));
    return { itemsList, shoppingList: core.listView(data), shoppingHistory: data.shoppingHistory };
};

// Only the stored fields are written back (no computed stock / section copies).
const raw = (state) => ({
    itemsList: state.itemsList.map(({ stock, ...i }) => i),
    shoppingList: state.shoppingList.map(({ section, ...s }) => s),
    shoppingHistory: state.shoppingHistory,
});

const useStore = create((set, get) => ({
    loading: true,
    itemsList: [],
    shoppingList: [],
    shoppingHistory: [],
    // Live: the list refreshes by itself when anyone changes it.
    fetch: () => {
        if (get().unsubscribe) return;
        const unsubscribe = api.subscribe((data) => set({ ...prepare(data), loading: false }));
        set({ unsubscribe });
    },
    mutate: (change) => {
        set(prepare(change(raw(get())))); // show it at once
        return api.mutate(change).catch((e) => console.error(e));
    },
    addShoppingItem: (itemName) => itemName && get().mutate((d) => core.addItems(d, itemName)),
    addSeveralShoppingItem: (itemNames) => itemNames && get().mutate((d) => core.addItems(d, itemNames)),
    changeItemName: (itemId, name) => get().mutate((d) => core.renameItem(d, itemId, name)),
    setItemBought: (id, bought) => get().mutate((d) => core.setBought(d, id, bought)),
    addShoppingItemQuantity: (id, qty) => get().mutate((d) => core.changeQty(d, id, qty)),
    moveShoppingItem: (id, direction) => get().mutate((d) => core.moveItem(d, id, direction)),
    deleteShoppingItem: (id) => get().mutate((d) => core.removeEntry(d, id)),
    clearList: () => get().mutate((d) => core.clearList(d)),
    getTrendStats: (itemId) => core.trendStats(itemId, get().shoppingHistory),
}));

export default useStore;
