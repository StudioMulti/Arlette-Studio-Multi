import { Link } from "react-router-dom";
import type { Buggy } from "@/api/types";
import BuggyFrame from "@/components/BuggyFrame";
import RowActions from "@/components/RowActions";
import { buggyTitle, deletedOn, statusLabels } from "@/lib/labels";
import s from "./style.module.css";

interface Props {
  buggy: Buggy;
  /** Omit to hide the delete button (technieker). */
  onDelete?: () => void;
}

/** Admin overview card for the grid view: catalogue card look, BuggyCardAdmin info. */
export default function BuggyCardAdminGrid({ buggy, onDelete }: Props) {
  const title = buggyTitle(buggy);

  return (
    <article className={s.card}>
      <BuggyFrame src={buggy.images[0]} alt={buggy.name} />
      <div className={s.info}>
        <div className={s.head}>
          <div>
            <h3 className={s.name}>{buggy.name}</h3>
            <p className={s.brand}>{buggy.brand}</p>
          </div>
          <RowActions
            className={s.actions}
            buttonClassName={s.icon}
            deleteClassName={s.delete}
            title={title}
            editTo={`/admin/buggies/${buggy.id}`}
            onDelete={onDelete}
          />
        </div>
        <dl className={s.specs}>
          <div>
            <dt>Status:</dt>
            <dd>{statusLabels[buggy.status]}</dd>
          </div>
          <div>
            <dt>Locatie:</dt>
            <dd>{buggy.zone}</dd>
          </div>
          <div>
            <dt>Max. gewicht kind:</dt>
            <dd>{buggy.maxWeightKg}&nbsp;kg</dd>
          </div>
        </dl>
        {buggy.scrappedAt && (
          <p className={s.note}>
            Wordt verwijderd op{" "}
            {deletedOn(buggy.scrappedAt)}
          </p>
        )}
      </div>
      <Link className={`btn ${s.button}`} to={`/admin/buggies/${buggy.id}/paspoort`} aria-label={`Paspoort openen: ${title}`}>
        Paspoort openen
      </Link>
    </article>
  );
}
