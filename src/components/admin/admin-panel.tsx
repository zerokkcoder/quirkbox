"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon, ChevronRightIcon, LayoutGridIcon, Link2Icon, ListTreeIcon, PlusIcon, XIcon } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { SiteFavicon } from "@/components/shared/site-favicon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Messages } from "@/lib/i18n";
import { navIcons } from "@/lib/nav/icons";

type Row = Record<string, string | number>;
type Resource = "domains" | "categories" | "links";

const PAGE_SIZE = 20;

const resourceIcons: Record<Resource, typeof LayoutGridIcon> = {
  domains: LayoutGridIcon,
  categories: ListTreeIcon,
  links: Link2Icon,
};

const columns: Record<Resource, string[]> = {
  domains: ["name", "slug", "icon", "sort_order"],
  categories: ["domain_id", "name", "sort_order"],
  links: ["category_id", "name", "url", "description", "details", "sort_order"],
};

export function AdminPanel({ labels }: { labels: Messages["admin"] }) {
  const resourceLabels: Record<Resource, string> = {
    domains: labels.domains,
    categories: labels.categories,
    links: labels.links,
  };

  const columnLabels: Record<Resource, Record<string, string>> = {
    domains: {
      id: labels.id,
      name: labels.name,
      slug: labels.slug,
      icon: labels.icon,
      sort_order: labels.sort,
      created_at: labels.createdAt,
    },
    categories: {
      id: labels.id,
      domain_id: labels.domain,
      name: labels.name,
      sort_order: labels.sort,
      created_at: labels.createdAt,
    },
    links: {
      id: labels.id,
      category_id: labels.category,
      name: labels.name,
      url: labels.url,
      description: labels.description,
      details: labels.details,
      sort_order: labels.sort,
      created_at: labels.createdAt,
    },
  };

  const [authed, setAuthed] = useState<boolean | null>(null);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [resource, setResource] = useState<Resource>("domains");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [domains, setDomains] = useState<Row[]>([]);
  const [categories, setCategories] = useState<Row[]>([]);
  const [selectedDomain, setSelectedDomain] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [iconSearch, setIconSearch] = useState("");
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");

  const domainNameOf = (id: string | number) =>
    String(domains.find((item) => String(item.id) === String(id))?.name ?? id);
  const categoryById = (id: string | number) =>
    categories.find((item) => String(item.id) === String(id));
  const orderedRows =
    resource === "categories"
      ? [...rows].sort((a, b) => {
          const domainOrderA = Number(
            domains.find((item) => String(item.id) === String(a.domain_id))?.sort_order ?? 0
          );
          const domainOrderB = Number(
            domains.find((item) => String(item.id) === String(b.domain_id))?.sort_order ?? 0
          );
          return domainOrderA - domainOrderB || Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
        })
      : rows;
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = orderedRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const load = useCallback(async () => {
    const response = await fetch(`/api/nav/${resource}`);
    if (response.ok) setRows((await response.json()) as Row[]);
  }, [resource]);

  const loadDomains = useCallback(async () => {
    const [domainResponse, categoryResponse] = await Promise.all([
      fetch("/api/nav/domains"),
      fetch("/api/nav/categories"),
    ]);
    if (domainResponse.ok) setDomains((await domainResponse.json()) as Row[]);
    if (categoryResponse.ok) setCategories((await categoryResponse.json()) as Row[]);
  }, []);

  useEffect(() => {
    fetch("/api/nav/auth")
      .then((r) => r.json())
      .then(async (data: { authenticated: boolean }) => {
        setAuthed(data.authenticated);
        if (data.authenticated) {
          await Promise.all([load(), loadDomains()]);
        }
      })
      .catch(() => setAuthed(false));
  }, [load, loadDomains]);

  useEffect(() => {
    if (!dialogOpen && !passwordDialogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDialogOpen(false);
        setPasswordDialogOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialogOpen, passwordDialogOpen]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/nav/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!response.ok) {
      setError(labels.invalid);
      return;
    }
    setAuthed(true);
    setPassword("");
    await Promise.all([load(), loadDomains()]);
  }

  async function logout() {
    await fetch("/api/nav/auth", { method: "DELETE" });
    setAuthed(false);
    setRows([]);
  }

  function closeDialog() {
    setDialogOpen(false);
    setIconPickerOpen(false);
    setDraft({});
    setError("");
  }

  function closePasswordDialog() {
    setPasswordDialogOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError("");
    if (!newPassword || newPassword !== confirmPassword) {
      setPasswordError(labels.passwordMismatch);
      return;
    }
    const response = await fetch("/api/nav/auth", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (response.status === 401) {
      setPasswordError(labels.currentPasswordInvalid);
      return;
    }
    if (!response.ok) {
      setPasswordError(labels.saveFailed);
      return;
    }
    closePasswordDialog();
    setPasswordNotice(labels.passwordChanged);
  }

  function openCreate() {
    setDraft({});
    setSelectedDomain(domains[0] ? String(domains[0].id) : "");
    setError("");
    setDialogOpen(true);
  }

  function openEdit(row: Row) {
    setDraft(
      Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value == null ? "" : String(value)]))
    );
    const category = categories.find((item) => String(item.id) === String(row.category_id));
    setSelectedDomain(category ? String(category.domain_id) : "");
    setError("");
    setDialogOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (resource === "links" && !draft.category_id) {
      setError(labels.selectCategory);
      return;
    }
    const editing = draft.id;
    const payload = Object.fromEntries(
      Object.entries(draft).filter(([key]) => key === "id" || columns[resource].includes(key))
    );
    const response = await fetch(`/api/nav/${resource}`, {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      setError(labels.saveFailed);
      return;
    }
    closeDialog();
    await Promise.all([load(), loadDomains()]);
  }

  async function remove(id: number) {
    if (!window.confirm(labels.confirmDelete)) return;
    await fetch(`/api/nav/${resource}?id=${id}`, { method: "DELETE" });
    await load();
  }

  const tableKeys = Object.keys(rows[0] ?? {}).filter(
    (key) => key !== "id" && !(resource === "links" && key === "details")
  );

  if (authed === null) {
    return (
      <div className="admin-login-stage">
        <p className="relative z-1 text-sm text-muted-foreground">{labels.loading}</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="admin-login-stage">
        <form
          onSubmit={login}
          className="admin-login-card flex flex-col gap-5 rounded-2xl border border-border/70 bg-card/90 p-7 backdrop-blur-md"
        >
          <div className="flex flex-col gap-1.5 text-center">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{labels.loginTitle}</h1>
            <p className="text-sm text-muted-foreground">{labels.loginHint}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="username">{labels.username}</Label>
            <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">{labels.password}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" className="w-full">{labels.login}</Button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="mesh-surface flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur-md">
          <div className="px-4 sm:px-6">
            <div className="flex min-h-16 items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <BrandMark size={22} />
                </span>
                <div className="flex flex-col">
                  <span className="font-heading text-base font-semibold tracking-tight">{labels.title}</span>
                  <span className="text-xs text-muted-foreground">{labels.subtitle}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {passwordNotice ? (
                  <span className="hidden text-xs text-primary sm:inline">{passwordNotice}</span>
                ) : null}
                <Button
                  variant="outline"
                  onClick={() => {
                    setPasswordNotice("");
                    setPasswordDialogOpen(true);
                  }}
                >
                  {labels.changePassword}
                </Button>
                <Button variant="outline" onClick={logout}>{labels.logout}</Button>
              </div>
            </div>
          </div>
        </header>

        <div className="grid flex-1 lg:grid-cols-[16rem_1fr]">
          <aside className="flex flex-col gap-1 border-b border-border/60 bg-muted/30 px-4 py-4 lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:border-r lg:border-b-0 lg:py-6">
            {(Object.keys(resourceLabels) as Resource[]).map((item) => {
              const Icon = resourceIcons[item];
              return (
                <Button
                  key={item}
                  variant={item === resource ? "secondary" : "ghost"}
                  onClick={() => {
                    setResource(item);
                    setPage(1);
                    closeDialog();
                  }}
                  className="justify-start gap-2"
                >
                  <Icon className="size-4" />
                  {resourceLabels[item]}
                </Button>
              );
            })}
          </aside>

          <main className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-heading text-2xl font-semibold tracking-tight">{resourceLabels[resource]}{labels.manage}</h1>
              <Button onClick={openCreate}>
                <PlusIcon />
                {labels.add}{resourceLabels[resource]}
              </Button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/70 bg-card">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead className="border-b border-border/70 bg-muted/50 text-xs tracking-wide text-muted-foreground uppercase">
                  <tr>
                    {resource === "links" ? (
                      <th className="px-4 py-3 font-medium whitespace-nowrap">{labels.siteIcon}</th>
                    ) : null}
                    {tableKeys.map((key) => (
                      <th key={key} className="px-4 py-3 font-medium whitespace-nowrap">
                        {resource === "links" && key === "category_id"
                          ? `${labels.domain} / ${labels.category}`
                          : (columnLabels[resource][key] ?? key)}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right font-medium whitespace-nowrap">{labels.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {pageRows.map((row, rowIndex) => {
                    const currentDomainId = String(row.domain_id ?? "");
                    const previousDomainId =
                      rowIndex > 0 ? String(pageRows[rowIndex - 1].domain_id ?? "") : null;
                    const showDomainHeader =
                      resource === "categories" && currentDomainId !== previousDomainId;
                    return (
                      <Fragment key={String(row.id)}>
                        {showDomainHeader ? (
                          <tr className="bg-muted/40">
                            <td
                              colSpan={tableKeys.length + 1}
                              className="px-4 py-2 text-xs font-semibold tracking-wide text-foreground"
                            >
                              {domainNameOf(currentDomainId)}
                            </td>
                          </tr>
                        ) : null}
                        <tr className="transition-colors hover:bg-hover/60">
                          {resource === "links" ? (
                            <td className="px-4 py-3">
                              <SiteFavicon url={String(row.url ?? "")} className="size-5" />
                            </td>
                          ) : null}
                          {tableKeys.map((key) => {
                            const value = row[key];
                            const Icon = key === "icon" ? navIcons[String(value)] : undefined;
                            const domainLabel =
                              key === "domain_id" && resource === "categories"
                                ? domainNameOf(value)
                                : undefined;
                            const category =
                              key === "category_id" && resource === "links"
                                ? categoryById(value)
                                : undefined;
                            const categoryLabel = category
                              ? `${domainNameOf(category.domain_id)} / ${category.name}`
                              : undefined;
                            return (
                              <td
                                key={key}
                                title={categoryLabel ?? domainLabel ?? String(value)}
                                className="max-w-64 truncate px-4 py-3 whitespace-nowrap text-muted-foreground"
                              >
                                {Icon ? (
                                  <span className="flex items-center gap-2">
                                    <Icon className="size-4 shrink-0 text-primary" />
                                    {String(value)}
                                  </span>
                                ) : domainLabel ? (
                                  domainLabel
                                ) : categoryLabel ? (
                                  categoryLabel
                                ) : (
                                  String(value)
                                )}
                              </td>
                            );
                          })}
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => openEdit(row)}>{labels.edit}</Button>
                              <Button variant="destructive" size="sm" onClick={() => remove(Number(row.id))}>{labels.delete}</Button>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={tableKeys.length + (resource === "links" ? 2 : 1)}
                        className="px-4 py-10 text-center text-muted-foreground"
                      >
                        {labels.empty}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {labels.pageInfo
                    .replace("{current}", String(currentPage))
                    .replace("{total}", String(totalPages))}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    <ChevronLeftIcon />
                    {labels.prev}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    {labels.next}
                    <ChevronRightIcon />
                  </Button>
                </div>
              </div>
          </main>
        </div>
      </div>

      {dialogOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="presentation"
              className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/60 p-4"
              onClick={closeDialog}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`${draft.id ? labels.edit : labels.add}${resourceLabels[resource]}`}
                onClick={(event) => event.stopPropagation()}
                className="my-auto w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl"
              >
                <div className="mb-5 flex items-center justify-between gap-4">
                  <h2 className="font-heading text-lg font-semibold tracking-tight">
                    {draft.id ? labels.edit : labels.add}{resourceLabels[resource]}
                  </h2>
                  <button
                    type="button"
                    aria-label={labels.close}
                    onClick={closeDialog}
                    className="rounded-full p-1 text-muted-foreground transition-[background-color,color,transform] hover:bg-hover hover:text-foreground active:scale-90"
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
                <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
                  {resource === "links" ? (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="link-domain">{labels.domain}</Label>
                      <select
                        id="link-domain"
                        value={selectedDomain}
                        onChange={(event) => {
                          setSelectedDomain(event.target.value);
                          setDraft({ ...draft, category_id: "" });
                        }}
                        className="h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <option value="">{labels.selectDomain}</option>
                        {domains.map((item) => (
                          <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  {columns[resource].map((column) => {
                    if (column === "icon") {
                      const SelectedIcon = navIcons[draft.icon ?? ""];
                      const options = Object.entries(navIcons).filter(([name]) =>
                        name.toLowerCase().includes(iconSearch.trim().toLowerCase())
                      );
                      return (
                        <div key={column} className="flex flex-col gap-1.5 sm:col-span-2">
                          <Label htmlFor={column}>{columnLabels[resource][column]}</Label>
                          <button
                            id={column}
                            type="button"
                            onClick={() => setIconPickerOpen((open) => !open)}
                            className="flex h-8 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none hover:bg-hover focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            {SelectedIcon ? <SelectedIcon className="size-4 text-primary" /> : null}
                            <span className="text-muted-foreground">{draft.icon || labels.chooseIcon}</span>
                          </button>
                          {iconPickerOpen ? (
                            <div className="mt-1 w-full rounded-xl border border-border bg-popover p-2 shadow-lg">
                              <Input
                                autoFocus
                                placeholder={labels.searchIcon}
                                value={iconSearch}
                                onChange={(event) => setIconSearch(event.target.value)}
                              />
                              <div className="mt-2 grid grid-cols-12 gap-1">
                                {options.map(([name, Icon]) => (
                                  <button
                                    key={name}
                                    type="button"
                                    title={name}
                                    aria-label={name}
                                    onClick={() => {
                                      setDraft({ ...draft, icon: name });
                                      setIconPickerOpen(false);
                                      setIconSearch("");
                                    }}
                                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                                  >
                                    <Icon className="size-4" />
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    }
                    if (column === "category_id") {
                      const options = categories.filter(
                        (item) => String(item.domain_id) === selectedDomain
                      );
                      return (
                        <div key={column} className="flex flex-col gap-1.5">
                          <Label htmlFor={column}>{columnLabels[resource][column]}</Label>
                          <select
                            id={column}
                            value={draft[column] ?? ""}
                            onChange={(event) => setDraft({ ...draft, [column]: event.target.value })}
                            className="h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <option value="">{labels.selectCategory}</option>
                            {options.map((item) => (
                              <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                    if (column === "details") {
                      return (
                        <div key={column} className="flex flex-col gap-1.5 sm:col-span-2">
                          <Label htmlFor={column}>{columnLabels[resource][column]}</Label>
                          <textarea
                            id={column}
                            rows={5}
                            value={draft[column] ?? ""}
                            onChange={(event) => setDraft({ ...draft, [column]: event.target.value })}
                            className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          />
                          <p className="text-xs text-muted-foreground">{labels.detailsHint}</p>
                        </div>
                      );
                    }
                    if (column === "domain_id") {
                      return (
                        <div key={column} className="flex flex-col gap-1.5">
                          <Label htmlFor={column}>{columnLabels[resource][column]}</Label>
                          <select
                            id={column}
                            value={draft[column] ?? ""}
                            onChange={(event) => setDraft({ ...draft, [column]: event.target.value })}
                            className="h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <option value="">{labels.selectDomain}</option>
                            {domains.map((item) => (
                              <option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                    return (
                      <div key={column} className="flex flex-col gap-1.5">
                        <Label htmlFor={column}>{columnLabels[resource][column]}</Label>
                        <Input
                          id={column}
                          value={draft[column] ?? ""}
                          onChange={(e) => setDraft({ ...draft, [column]: e.target.value })}
                        />
                      </div>
                    );
                  })}
                  {error ? <p className="text-sm text-destructive sm:col-span-2">{error}</p> : null}
                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <Button type="button" variant="ghost" onClick={closeDialog}>{labels.cancel}</Button>
                    <Button type="submit">{draft.id ? labels.update : labels.add}</Button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )
        : null}

      {passwordDialogOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="presentation"
              className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-black/60 p-4"
              onClick={closePasswordDialog}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={labels.changePassword}
                className="h-fit w-full max-w-sm rounded-2xl border border-border/70 bg-card p-5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-heading text-lg font-semibold tracking-tight">{labels.changePassword}</h2>
                  <button
                    type="button"
                    aria-label={labels.close}
                    onClick={closePasswordDialog}
                    className="rounded-full p-1 text-muted-foreground transition-[background-color,color,transform] hover:bg-hover hover:text-foreground active:scale-90"
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
                <form onSubmit={savePassword} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="current-password">{labels.currentPassword}</Label>
                    <Input
                      id="current-password"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="new-password">{labels.newPassword}</Label>
                    <Input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="confirm-password">{labels.confirmPassword}</Label>
                    <Input
                      id="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      required
                    />
                  </div>
                  {passwordError ? <p className="text-sm text-destructive">{passwordError}</p> : null}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={closePasswordDialog}>{labels.cancel}</Button>
                    <Button type="submit">{labels.update}</Button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
