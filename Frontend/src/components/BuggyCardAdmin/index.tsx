import { Link } from "react-router-dom";
import type { Buggy } from "@/api/types";
import BuggyPhoto from "@/components/BuggyPhoto";
import RowActions from "@/components/RowActions";
import { buggyTitle, deletedOn, statusLabels } from "@/lib/labels";
import s from "./style.module.css";

interface Props {
  buggy: Buggy;
  /** Omit to hide the delete button (technieker). */
  onDelete?: () => void;
}

/** Admin overview row ("BuggyCardAdm" in Figma). */
export default function BuggyCardAdmin({ buggy, onDelete }: Props) {
  const title = buggyTitle(buggy);

  return (
    <article className={s.card}>
      <div className={s.top}>
        <div className={s.frame}>
          <div className={s.inner}>
            <BuggyPhoto src={buggy.images[0]} alt={buggy.name} placeholderClassName={s.placeholder} />
          </div>
        </div>
        <div className={s.info}>
          <h3>{title}</h3>
          <p>Status: {statusLabels[buggy.status]}</p>
          {buggy.scrappedAt && (
            <p>
              Wordt verwijderd op{" "}
              {deletedOn(buggy.scrappedAt)}
            </p>
          )}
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
      <div className={s.bottom}>
        <dl className={s.specs}>
          <div>
            <dt>Locatie:</dt>
            <dd>{buggy.zone}</dd>
          </div>
          <div>
            <dt>Max. gewicht kind:</dt>
            <dd>{buggy.maxWeightKg} kg</dd>
          </div>
        </dl>
        <Link className={`btn ${s.print}`} to={`/admin/buggies/${buggy.id}/paspoort`} aria-label={`Paspoort openen: ${title}`}>
          Paspoort openen
        </Link>
      </div>
    </article>
  );
}
