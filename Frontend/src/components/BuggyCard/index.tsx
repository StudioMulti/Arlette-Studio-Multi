import { Link } from "react-router-dom";
import type { Buggy } from "@/api/types";
import BuggyFrame from "@/components/BuggyFrame";
import s from "./style.module.css";

interface Props {
  buggy: Buggy;
}

/**
 * Catalogue card ("BuggyCard" / "BuggyCardNieuw" in Figma — one component).
 * Dimmed when lent out.
 */
export default function BuggyCard({ buggy }: Props) {
  const lent = buggy.status === "uitgeleend";

  return (
    <article className={`${s.card} ${lent ? s.lent : ""}`}>
      <BuggyFrame src={buggy.images[0]} alt={buggy.name}>
      </BuggyFrame>
      <div className={s.info}>
        <h3 className={s.name}>{buggy.name}</h3>
        <p className={s.brand}>{buggy.brand}</p>
      </div>
      <Link className={`btn ${s.button}`} to={`/buggy/${buggy.id}`}>
        {buggy.status === "beschikbaar" ? "Reserveer nu" : "Bekijk"}
      </Link>
    </article>
  );
}
