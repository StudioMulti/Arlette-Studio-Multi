import { useState } from "react";
import { Outlet, useSearchParams } from "react-router-dom";
import { deleteStaffAccount, deleteVolunteer, getStaffAccounts, getVolunteers } from "@/api";
import type { Role, StaffAccount, Volunteer } from "@/api/types";
import AdminList from "@/components/AdminList";
import Avatar from "@/components/Avatar";
import RowActions from "@/components/RowActions";
import Container from "@/components/Container";
import PageHeading from "@/components/PageHeading";
import SegmentedControl from "@/components/SegmentedControl";
import { useApi } from "@/hooks/useApi";
import { useConfirm } from "@/hooks/useConfirm";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/errors";
import { roleLabels } from "@/lib/labels";
import s from "./style.module.css";

/** For the add/edit dialogs rendered in the Outlet. */
export interface AccountsContext {
  volunteers: Volunteer[] | null;
  staff: StaffAccount[] | null;
  reload: () => void;
}

type RoleFilter = "alle" | Role;

/** "?rol=" values; anything else shows every account. */
const FILTERS: { value: RoleFilter; label: string }[] = [
  { value: "alle", label: "Alle" },
  ...(["admin", "technieker", "vrijwilliger"] as const).map((value) => ({ value, label: value === "vrijwilliger" ? "Babytheek" : roleLabels[value] })),
];

interface Row {
  key: string;
  role: Role;
  firstName: string;
  lastName: string;
  photo: string | null;
  /** Third column: gemeente for volunteers, e-mail for staff */
  extraLabel: string;
  extra: string;
  editTo: string;
  onDelete?: () => void;
}

/**
 * "Overzicht accounts" (admin only): admins, techniekers and vrijwilligers in one list.
 * An admin can't delete their own account.
 */
export default function AdminVolunteers() {
  const volunteers = useApi(() => getVolunteers(), []);
  const staff = useApi(() => getStaffAccounts(), []);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();
  const me = useAuth().user;
  // In the URL, so the dashboard can link to one role
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.value === params.get("rol"))?.value ?? "alle";
  const setFilter = (value: RoleFilter): void =>
    setParams(value === "alle" ? {} : { rol: value }, { replace: true });
  const search = params.size ? `?${params}` : "";
  const addTo = `/admin/vrijwilligers/nieuw${filter === "alle" ? "" : `?rol=${filter}`}`;

  const reload = (): void => {
    volunteers.retry();
    staff.retry();
  };

  const confirmDelete = async (name: string, del: () => Promise<unknown>): Promise<void> => {
    if (!(await confirm({ text: `Account van ${name} verwijderen?`, confirmLabel: "Verwijderen" }))) return;
    setDeleteError(null);
    try {
      await del();
      reload();
    } catch (err) {
      setDeleteError(errorMessage(err));
    }
  };

  const rows: Row[] = [
    ...(staff.data ?? []).map((a) => ({
      key: `s${a.id}`,
      role: a.role,
      firstName: a.firstName,
      lastName: a.lastName,
      photo: null,
      extraLabel: "E-mail:",
      extra: a.email,
      editTo: `/admin/vrijwilligers/medewerker/${a.id}${search}`,
      onDelete: a.id === me?.id ? undefined : () => void confirmDelete(`${a.firstName} ${a.lastName}`, () => deleteStaffAccount(a.id)),
    })),
    ...(volunteers.data ?? []).map((v) => ({
      key: `v${v.id}`,
      role: "vrijwilliger" as const,
      firstName: v.firstName,
      lastName: v.lastName,
      photo: v.photo,
      extraLabel: "Gemeente:",
      extra: v.municipality || "–",
      editTo: `/admin/vrijwilligers/${v.id}${search}`,
      onDelete: () => void confirmDelete(`${v.firstName} ${v.lastName}`, () => deleteVolunteer(v.id)),
    })),
  ].filter((r) => filter === "alle" || r.role === filter);

  const loading = volunteers.loading || staff.loading;

  return (
    <div>
      {dialog}
      <Container>
        <PageHeading title="Overzicht accounts" backTo="/admin" />

        <SegmentedControl
          className={s.filter}
          aria-label="Toon accounts"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />

        <AdminList
          className={s.list}
          title="Bestaande accounts"
          addTo={addTo}
          addLabel="Account aanmaken"
          addClassName={s.add}
          loading={loading}
          error={volunteers.error ?? staff.error ?? deleteError}
          emptyText={!loading && rows.length === 0 ? "Nog geen accounts." : null}
        >
          {rows.map((r) => (
            <article key={r.key} className={`rowCard ${s.row}`}>
              <Avatar className={s.avatar} src={r.photo} />
              <dl className={s.fields}>
                <div>
                  <dt>Voornaam:</dt>
                  <dd title={r.firstName}>{r.firstName}</dd>
                </div>
                <div>
                  <dt>Achternaam:</dt>
                  <dd title={r.lastName}>{r.lastName}</dd>
                </div>
                <div>
                  <dt>{r.extraLabel}</dt>
                  <dd title={r.extra}>{r.extra}</dd>
                </div>
              </dl>
              <RowActions
                className={s.actions}
                editClassName={s.edit}
                title={`${r.firstName} ${r.lastName}`}
                editTo={r.editTo}
                onDelete={r.onDelete}
                size={32}
              />
            </article>
          ))}
        </AdminList>

        <Outlet context={{ volunteers: volunteers.data, staff: staff.data, reload } satisfies AccountsContext} />
      </Container>
    </div>
  );
}
