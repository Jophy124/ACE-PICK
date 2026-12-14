(function () {
    'use strict';

    const CART_KEY = 'acePickCartV1';
    const HISTORY_KEY = 'acePickSearchHistoryV1';
    const MAX_HISTORY = 8;

    function read(key, fallback) {
        try {
            const parsed = JSON.parse(window.localStorage.getItem(key));
            return parsed === null ? fallback : parsed;
        } catch (error) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            // Browsers that block storage still retain the rest of the shop experience.
        }
    }

    function cartId(item) {
        return String(item.id || item.name || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
    }

    function getCart() {
        const cart = read(CART_KEY, []);
        return Array.isArray(cart) ? cart.filter((item) => item && item.id && Number(item.quantity) > 0) : [];
    }

    function setCart(cart) {
        write(CART_KEY, cart);
        window.dispatchEvent(new CustomEvent('acepick:cartchange', { detail: getCart() }));
    }

    function addToCart(item, quantity) {
        const id = cartId(item);
        const qty = Math.max(1, Math.min(5000, Math.round(Number(quantity) || 1)));
        if (!id || !item.name || !Number.isFinite(Number(item.price))) return getCart();

        const cart = getCart();
        const existing = cart.find((cartItem) => cartItem.id === id);
        if (existing) {
            existing.quantity = Math.min(5000, Number(existing.quantity) + qty);
        } else {
            cart.push({
                id,
                name: String(item.name).slice(0, 180),
                price: Math.max(0, Number(item.price)),
                image: String(item.image || '').slice(0, 500),
                category: String(item.category || 'Product').slice(0, 80),
                quantity: qty
            });
        }
        setCart(cart);
        return getCart();
    }

    function updateQuantity(id, quantity) {
        const next = Math.round(Number(quantity) || 0);
        const cart = getCart()
            .map((item) => item.id === id ? { ...item, quantity: Math.min(5000, next) } : item)
            .filter((item) => item.quantity > 0);
        setCart(cart);
        return getCart();
    }

    function removeFromCart(id) {
        const cart = getCart().filter((item) => item.id !== id);
        setCart(cart);
        return cart;
    }

    function cartCount() {
        return getCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    }

    function cartSubtotal() {
        return getCart().reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
    }

    function getSearchHistory() {
        const history = read(HISTORY_KEY, []);
        return Array.isArray(history) ? history.filter((term) => typeof term === 'string').slice(0, MAX_HISTORY) : [];
    }

    function saveSearch(term) {
        const normalized = String(term || '').trim().slice(0, 80);
        if (!normalized) return getSearchHistory();
        const history = getSearchHistory().filter((item) => item.toLowerCase() !== normalized.toLowerCase());
        history.unshift(normalized);
        write(HISTORY_KEY, history.slice(0, MAX_HISTORY));
        return getSearchHistory();
    }

    function removeSearchHistory(term) {
        const history = getSearchHistory().filter((item) => item !== term);
        write(HISTORY_KEY, history);
        return history;
    }

    window.AcePickStore = {
        getCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        cartCount,
        cartSubtotal,
        getSearchHistory,
        saveSearch,
        removeSearchHistory
    };
}());
