import { useEffect, useId, useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { getBuggies } from '@/api';
import type { Buggy } from '@/api/types';
import { buildSuggestions, exactBuggy, type Suggestion } from '@/lib/search';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { cartBadgeLabel } from '@/lib/rental';
import Container from '@/components/Container';
import styles from './style.module.css';

export default function Header() {
    const { user, logout } = useAuth();
    const { count } = useCart();
    const badge = cartBadgeLabel(count);
    const navigate = useNavigate();
    // The admin pages have their own search; the catalogue search is noise there.
    const isAdmin = useLocation().pathname.startsWith("/admin");
    const [query, setQuery] = useState("");
    const headerRef = useRef<HTMLElement>(null);
    const [data, setData] = useState<Buggy[] | null>(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const listId = useId();
    const suggestions = open && data ? buildSuggestions(query, data) : [];

    // Load search data lazily, on first focus.
    function loadData() {
        if (data) return;
        getBuggies()
            .then(setData)
            .catch(() => setData([]));
    }

    function go(s: Suggestion) {
        setOpen(false);
        setActive(-1);
        setQuery(s.kind === "search" ? query : "");
        navigate(s.to);
    }

    function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Escape") return setOpen(false);
        if (!suggestions.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const n = suggestions.length;
            setActive((i) => (e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n));
        } else if (e.key === "Tab" && active >= 0 && suggestions[active].kind !== "search") {
            // Tab completes the text instead of navigating.
            e.preventDefault();
            setQuery(suggestions[active].label);
            setActive(-1);
        }
    }

    // Publish the header height so pages can fit content above the fold.
    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;
        const root = document.documentElement;
        const observer = new ResizeObserver(() => {
            root.style.setProperty("--header-h", `${el.offsetHeight}px`);
        });
        observer.observe(el);
        return () => {
            observer.disconnect();
            root.style.removeProperty("--header-h");
        };
    }, []);

    function handleSearch(e: SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();
        if (active >= 0 && suggestions[active]) return go(suggestions[active]);
        const q = query.trim();
        setOpen(false);
        // Exact ID, code or intake code: straight to the buggy.
        const hit = data && exactBuggy(data, q);
        if (hit) {
            setQuery("");
            return navigate(`/buggy/${hit.id}`);
        }
        navigate(q ? `/catalogus?q=${encodeURIComponent(q)}` : "/catalogus");
    }

    async function handleLogout() {
        await logout();
        navigate("/login");
    }

    return (
        <header ref={headerRef} className={styles.header}>
            <Container>
                <div className={styles.content}>
                    <Link to="/" aria-label="Arlette — naar start">
                        <img src="/assets/logo_small.svg" alt="Arlette-logo" />
                    </Link>
                    {!isAdmin && (
                        <form className={styles.searchForm} onSubmit={handleSearch} role="search">
                            <input
                                type="text"
                                aria-label="Zoeken"
                                placeholder="Zoek op naam, merk, ID of code"
                                value={query}
                                role="combobox"
                                aria-autocomplete="list"
                                aria-expanded={suggestions.length > 0}
                                aria-controls={listId}
                                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                                onFocus={() => { loadData(); setOpen(true); }}
                                onBlur={() => setOpen(false)}
                                onKeyDown={handleKeyDown}
                                onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
                            />
                            {suggestions.length > 0 && (
                                <ul id={listId} role="listbox" className={styles.suggestions}>
                                    {suggestions.map((s, i) => (
                                        <li
                                            key={`${s.kind}-${s.to}`}
                                            id={`${listId}-${i}`}
                                            role="option"
                                            aria-selected={i === active}
                                            className={i === active ? styles.active : undefined}
                                            // mousedown: fires before the input's blur closes the list
                                            onMouseDown={(e) => { e.preventDefault(); go(s); }}
                                        >
                                            <span>{s.label}</span>
                                            <small>{s.hint}</small>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <button className={styles.btnSearch} type="submit" aria-label="Zoeken">
                                <img src="/assets/search.svg" alt="" />
                            </button>
                        </form>
                    )}
                    <div className={styles.userProfile}>
                        {user && <span>{user.firstName}</span>}
                        <button className="btnSmall" type="button" onClick={handleLogout}>
                            Uitloggen
                        </button>
                        {!isAdmin && (
                            <Link
                                className={styles.cart}
                                to="/winkelwagen"
                                aria-label={count ? `Winkelwagen, ${count} ${count === 1 ? "buggy" : "buggy’s"}` : "Winkelwagen, leeg"}
                            >
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
                                </svg>
                                {badge && <span className={styles.badge} aria-hidden="true">{badge}</span>}
                            </Link>
                        )}
                    </div>
                </div>
            </Container>
        </header>
    );
}
