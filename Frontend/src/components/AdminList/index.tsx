import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import s from "./style.module.css";
import ErrorText from "@/components/ErrorText";

interface Props {
  /** Omit when the page heading already says it. */
  title?: string;
  /** Route of the "+" tile. Omit for a read-only list. */
  addTo?: string;
  addLabel?: string;
  /** Extra class for the "+" tile (row lists). */
  addClassName?: string;
  /** Optional controls between the heading and the "+" tile (search…). */
  toolbar?: ReactNode;
  loading?: boolean;
  error?: string | null;
  /** Shown instead of the rows when there are none (null: nothing loaded yet). */
  emptyText?: string | null;
  className?: string;
  /** Lay the children out as a card grid instead of rows. */
  grid?: boolean;
  /** AdminRow elements. */
  children?: ReactNode;
}

/** The list half of an admin overview ("Bestaande …"): shared by buggies and volunteers. */
export default function AdminList({
  title,
  addTo,
  addLabel,
  addClassName,
  toolbar,
  loading,
  error,
  emptyText,
  className,
  grid,
  children,
}: Props) {
  return (
    <section className={className ? `${s.list} ${className}` : s.list}>
      {title && <h2>{title}</h2>}
      {toolbar}
      {addTo && !grid && (
        <Link className={`addTile ${s.add} ${addClassName ?? ""}`} to={addTo} aria-label={addLabel}>
          +
        </Link>
      )}

      {loading && <p className={s.message} role="status">Laden…</p>}
      <ErrorText className={s.message}>{error}</ErrorText>
      {emptyText && <p className={s.message}>{emptyText}</p>}
      {grid ? (
        <div className="cardGrid">
          {addTo && (
            <Link className={`addTile ${s.addCard}`} to={addTo} aria-label={addLabel}>
              +
            </Link>
          )}
          {!emptyText && children}
        </div>
      ) : (
        !emptyText && <div className="rowList">{children}</div>
      )}
    </section>
  );
}
