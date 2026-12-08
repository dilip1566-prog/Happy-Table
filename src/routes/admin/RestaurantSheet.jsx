import { useEffect, useMemo, useState } from 'react'
import {
  addMenuItemToRestaurant,
  addStaff,
  bulkAddMenuItems,
  recordMenuDeclaration,
  deleteMenuItemFromRestaurant,
  fetchRestaurantMenu,
  fetchRestaurantContact,
  fetchRestaurantStaff,
  saveRestaurantContact,
  sendPasswordReset,
  updateRestaurant,
} from '../../data'
import { roleLabel } from '../../auth/permissions'
import { publicTenantUrl, tenantUrl } from '../../tenant/resolve'
import { formatMoney } from '../../lib/format'
import { signInHandle } from '../../lib/staffLogin'
import { slugifyCategory, usableRows } from '../../lib/menuImport'
import {
  Banner,
  Button,
  DietMark,
  Field,
  NutsMark,
  Sheet,
  Spinner,
  inputClass,
} from '../../components/ui'
import { PasswordField } from '../../components/PasswordField'
import { CopyableLink } from '../../components/CopyableLink'
import { MenuPaste, useMenuPaste } from './MenuPaste'
import {
  BLANK_DECLARATION,
  MenuDeclaration,
  declarationProblem,
} from '../../components/MenuDeclaration'

const STATUSES = [
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
]

/**
 * One restaurant, opened from its card.
 *
 * Opens on the account, not the menu.
 *
 * It used to open on the menu, on the reasoning that the menu is what people
 * come back to. That was wrong about who uses this screen. The operator
 * clicks Manage to look at a restaurant - who they are, whether they are
 * live - and is met instead by two hundred of somebody else's dishes, which
 * answers a question nobody asked. The menu is still a tab away, and the
 * restaurant edits its own anyway.
 */
export default function RestaurantSheet({ restaurant, onClose, onChanged }) {
  const [tab, setTab] = useState('account')
  // Menu and Team are folded away until asked for.
  //
  // Not deleted, and the distinction matters: the Menu tab here is still the
  // only bulk import anywhere in the app, so a restaurant with two hundred
  // dishes has no other way in until that lives on their own screen. Once it
  // does, this can go.
  const [advanced, setAdvanced] = useState(false)

  return (
    <Sheet
      title={restaurant.name}
      onClose={onClose}
      width="max-w-3xl"
    >
      {advanced && (
        <div className="mb-5 flex gap-1 rounded-control border border-line bg-sunken p-1">
          <TabButton active={tab === 'account'} onClick={() => setTab('account')}>
            Details
          </TabButton>
          <TabButton active={tab === 'staff'} onClick={() => setTab('staff')}>
            Team & Logins
          </TabButton>
          <TabButton active={tab === 'menu'} onClick={() => setTab('menu')}>
            Menu
          </TabButton>
        </div>
      )}

      {tab === 'menu' && advanced && (
        <MenuManager restaurant={restaurant} onChanged={onChanged} />
      )}
      {tab === 'staff' && advanced && (
        <StaffManager restaurant={restaurant} onChanged={onChanged} />
      )}
      {(tab === 'account' || !advanced) && (
        <AccountPanel restaurant={restaurant} onChanged={onChanged} />
      )}

      {/* Quiet, at the bottom, and off by default. The restaurant runs its
          own menu and its own team; the operator is here to know who they
          are. These are for the occasions that goes wrong. */}
      {!advanced && (
        <button
          type="button"
          onClick={() => setAdvanced(true)}
          className="mt-7 block w-full border-t border-line pt-4 text-center text-[12px] text-ink-faint transition-colors hover:text-ink"
        >
          Their menu and team &rarr;
        </button>
      )}
    </Sheet>
  )
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded-[7px] px-4 py-2 text-[13px] font-semibold transition-colors ${
        active ? 'bg-raised text-ink' : 'text-ink-faint hover:text-ink-soft'
      }`}
    >
      {children}
    </button>
  )
}

/* ========================================================================== */
/* Menu                                                                       */
/* ========================================================================== */

function MenuManager({ restaurant, onChanged }) {
  const [menu, setMenu] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [filter, setFilter] = useState('')

  // STRICT UNMOUNT: the sheet can be closed mid-read, and a setState after
  // that is a warning in dev and a leak in principle.
  useEffect(() => {
    let alive = true
    setMenu(null)
    fetchRestaurantMenu(restaurant.id)
      .then((rows) => alive && setMenu(rows))
      .catch((err) => alive && setError(err))
    return () => {
      alive = false
    }
  }, [restaurant.id])

  const reload = async () => {
    try {
      setMenu(await fetchRestaurantMenu(restaurant.id))
      onChanged?.()
    } catch (err) {
      setError(err)
    }
  }

  const categories = restaurant.categories ?? []
  const labelFor = useMemo(() => {
    const map = new Map(categories.map((category) => [category.id, category.label]))
    return (id) => map.get(id) ?? id
  }, [categories])

  const shown = useMemo(() => {
    if (!menu) return []
    const needle = filter.trim().toLowerCase()
    if (!needle) return menu
    return menu.filter(
      (dish) =>
        dish.name.toLowerCase().includes(needle) ||
        labelFor(dish.category).toLowerCase().includes(needle)
    )
  }, [menu, filter, labelFor])

  // Grouped by section, in the restaurant's own category order where it has
  // one — a menu listed alphabetically is a menu nobody recognises.
  const grouped = useMemo(() => {
    const order = new Map(categories.map((category, index) => [category.id, index]))
    const buckets = new Map()
    for (const dish of shown) {
      if (!buckets.has(dish.category)) buckets.set(dish.category, [])
      buckets.get(dish.category).push(dish)
    }
    return [...buckets.entries()].sort(
      ([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999)
    )
  }, [shown, categories])

  const remove = async (dish) => {
    setError(null)
    setNotice(null)
    try {
      await deleteMenuItemFromRestaurant(restaurant.id, dish.id)
      setMenu((rows) => rows.filter((row) => row.id !== dish.id))
      setNotice(`${dish.name} removed.`)
      onChanged?.()
    } catch (err) {
      setError(err)
    }
  }

  if (error && !menu) {
    return (
      <Banner tone="bad" onDismiss={() => setError(null)}>
        {error}
      </Banner>
    )
  }

  if (!menu) {
    return (
      <div className="grid place-items-center py-14">
        <Spinner label="Reading the menu" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={`Search ${menu.length} dishes`}
          className={`${inputClass} h-10 min-w-0 flex-1 text-[14px]`}
        />
        <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
          Add a dish
        </Button>
        <Button size="sm" onClick={() => setImporting((on) => !on)}>
          {importing ? 'Close importer' : 'Bulk import'}
        </Button>
      </div>

      {importing && (
        <BulkImporter
          restaurant={restaurant}
          onDone={async (added) => {
            setImporting(false)
            setNotice(`${added} ${added === 1 ? 'dish' : 'dishes'} added.`)
            await reload()
          }}
        />
      )}

      {adding && (
        <QuickAddDish
          restaurant={restaurant}
          onCancel={() => setAdding(false)}
          onAdded={async (name) => {
            setAdding(false)
            setNotice(`${name} added.`)
            await reload()
          }}
        />
      )}

      <Banner tone="good" onDismiss={() => setNotice(null)}>
        {notice}
      </Banner>
      <Banner tone="bad" onDismiss={() => setError(null)}>
        {error}
      </Banner>

      {menu.length === 0 ? (
        <div className="rounded-card border border-line bg-sunken px-6 py-12 text-center">
          <p className="text-[14px] text-ink-soft">This menu is empty.</p>
          <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-relaxed text-ink-faint">
            Until there is at least one dish, a guest scanning a table has
            nothing to browse and the restaurant will look broken. Paste their
            menu in with Bulk import.
          </p>
        </div>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-ink-faint">
          Nothing matches “{filter}”.
        </p>
      ) : (
        <div className="space-y-5">
          {grouped.map(([categoryId, dishes]) => (
            <section key={categoryId}>
              <h4 className="mb-2 flex items-baseline justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                  {labelFor(categoryId)}
                </span>
                <span className="tabular text-[11px] text-ink-faint">
                  {dishes.length}
                </span>
              </h4>
              <div className="overflow-hidden rounded-card border border-line">
                {dishes.map((dish, index) => (
                  <DishRow
                    key={dish.id}
                    dish={dish}
                    first={index === 0}
                    onRemove={() => remove(dish)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

function DishRow({ dish, first, onRemove }) {
  const [confirming, setConfirming] = useState(false)

  return (
    <div
      className={`flex items-center gap-3 px-3.5 py-2.5 ${first ? '' : 'border-t border-line'}`}
    >
      <span className="tabular w-8 shrink-0 text-[11px] text-ink-faint">
        {dish.no ?? '—'}
      </span>

      <span className="flex shrink-0 items-center gap-1">
        <DietMark diet={dish.diet} size={13} />
        {dish.nuts && <NutsMark size={13} />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px]">{dish.name}</span>
        {dish.description && (
          <span className="block truncate text-[11.5px] text-ink-faint">
            {dish.description}
          </span>
        )}
      </span>

      <span className="tabular shrink-0 text-[14px] text-ink-soft">
        {formatMoney(dish.price)}
      </span>

      {/* Two taps to delete, because the one-tap version of this removes a
          dish from a live menu with no undo. */}
      {confirming ? (
        <span className="flex shrink-0 gap-1">
          <Button size="sm" variant="danger" onClick={onRemove}>
            Delete
          </Button>
          <Button size="sm" variant="quiet" onClick={() => setConfirming(false)}>
            No
          </Button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Remove ${dish.name}`}
          className="shrink-0 rounded-control px-2 py-1 text-[12px] text-ink-faint transition-colors hover:text-state-late"
        >
          Remove
        </button>
      )}
    </div>
  )
}

function QuickAddDish({ restaurant, onAdded, onCancel }) {
  const categories = restaurant.categories ?? []
  const [form, setForm] = useState({
    name: '',
    price: '',
    category: categories[0]?.id ?? '',
    newCategory: '',
    description: '',
    diet: 'veg',
    nuts: false,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const set = (field) => (event) => {
    setError(null)
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((f) => ({ ...f, [field]: value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const makingNew = form.category === '__new'
      const label = makingNew ? form.newCategory.trim() : null
      if (makingNew && !label) throw new Error('Name the new section.')

      await addMenuItemToRestaurant(restaurant.id, {
        name: form.name,
        price: Number(form.price),
        category: makingNew ? slugifyCategory(label) : form.category || 'mains',
        categoryLabel: label ?? undefined,
        description: form.description,
        diet: form.diet,
        nuts: form.nuts,
      })
      onAdded(form.name.trim())
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-card border border-line bg-sunken p-4"
      noValidate
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
        <Field label="Dish name">
          <input
            required
            autoFocus
            value={form.name}
            onChange={set('name')}
            placeholder="Paneer Tikka"
            className={inputClass}
          />
        </Field>
        <Field label="Price">
          <input
            required
            type="number"
            min="0"
            step="0.05"
            value={form.price}
            onChange={set('price')}
            placeholder="6.50"
            className={inputClass}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Section">
          <select value={form.category} onChange={set('category')} className={inputClass}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
            <option value="__new">+ New section…</option>
          </select>
        </Field>
        <Field label="Diet">
          <select value={form.diet} onChange={set('diet')} className={inputClass}>
            <option value="veg">Vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="non-veg">Non-vegetarian</option>
          </select>
        </Field>
      </div>

      {form.category === '__new' && (
        <Field label="New section name">
          <input
            value={form.newCategory}
            onChange={set('newCategory')}
            placeholder="Tandoor"
            className={inputClass}
          />
        </Field>
      )}

      <Field label="Description">
        <input
          value={form.description}
          onChange={set('description')}
          placeholder="Charred paneer with peppers and onion"
          className={inputClass}
        />
      </Field>

      <label className="flex items-center gap-2.5 text-[13px] text-ink-soft">
        <input
          type="checkbox"
          checked={form.nuts}
          onChange={set('nuts')}
          className="size-4 accent-[var(--color-accent)]"
        />
        Contains nuts
      </label>

      <Banner tone="bad" onDismiss={() => setError(null)}>
        {error}
      </Banner>

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? 'Adding…' : 'Add dish'}
        </Button>
        <Button type="button" size="sm" variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function BulkImporter({ restaurant, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const paste = useMenuPaste({ categories: restaurant.categories ?? [] })
  const good = usableRows(paste.rows)

  const [declaration, setDeclaration] = useState(BLANK_DECLARATION)
  const notDeclared = declarationProblem(declaration)

  const commit = async () => {
    setBusy(true)
    setError(null)
    try {
      // Written first, and allowed to fail the whole import. A menu that is
      // live with no record of who checked it is the exact situation this
      // exists to prevent, so it cannot be the step that gets skipped when
      // something goes wrong halfway.
      await recordMenuDeclaration(restaurant.id, {
        name: declaration.name,
        itemCount: good.length,
        source: 'operator-import',
      })

      const { added } = await bulkAddMenuItems(
        restaurant.id,
        good.map((row) => ({
          name: row.name,
          price: row.price,
          no: row.no,
          code: row.code ?? null,
          category: row.category,
          categoryLabel: row.categoryLabel,
          description: row.description,
          diet: row.diet,
        }))
      )
      paste.setText('')
      setDeclaration(BLANK_DECLARATION)
      onDone(added)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3 rounded-card border border-line bg-sunken p-4">
      <MenuPaste paste={paste} categories={restaurant.categories ?? []} />

      {/* Only once there is something to declare. Asking before anything has
          been parsed is asking somebody to confirm an empty sheet. */}
      {good.length > 0 && (
        <MenuDeclaration
          value={declaration}
          onChange={setDeclaration}
          itemCount={good.length}
        />
      )}

      <Banner tone="bad" onDismiss={() => setError(null)}>
        {error}
      </Banner>

      <Button full disabled={busy || !good.length || Boolean(notDeclared)} onClick={commit}>
        {busy
          ? 'Adding…'
          : good.length
            ? `Commit ${good.length} ${good.length === 1 ? 'dish' : 'dishes'} to the menu`
            : 'Nothing to commit yet'}
      </Button>

      {/* The reason under the button rather than a dead control. */}
      {good.length > 0 && notDeclared && !busy && (
        <p className="text-center text-[12px] text-ink-faint">{notDeclared}</p>
      )}
    </div>
  )
}

/* ========================================================================== */
/* Account                                                                    */
/* ========================================================================== */

function AccountPanel({ restaurant, onChanged }) {
  const [form, setForm] = useState({
    name: restaurant.name ?? '',
    tagline: restaurant.tagline ?? '',
    customDomain: restaurant.customDomain ?? '',
    status: restaurant.status ?? 'active',
  })
  // Who they are, from the private record. Two sources on one form because
  // they are one thing to the person filling it in - the name goes on a
  // guest's phone, the phone number goes nowhere near it, and nobody using
  // this screen should have to think about which is which.
  const [contact, setContact] = useState({
    ownerName: '',
    email: '',
    phone: '',
    notes: '',
  })
  const [loadingContact, setLoadingContact] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let alive = true
    fetchRestaurantContact(restaurant.id)
      .then((found) => {
        if (alive) setContact(found)
      })
      .catch((err) => {
        // Said out loud rather than swallowed. This used to fall through to
        // an empty card, so a refused read and a restaurant we hold no
        // details for looked exactly the same - and the first of those is a
        // thing to fix, not a thing to shrug at.
        if (alive) setError(err)
      })
      .finally(() => {
        if (alive) setLoadingContact(false)
      })
    return () => {
      alive = false
    } // STRICT UNMOUNT
  }, [restaurant.id])

  const set = (field) => (event) => {
    setError(null)
    setSaved(false)
    setForm((f) => ({ ...f, [field]: event.target.value }))
  }

  const setContactField = (field) => (event) => {
    setError(null)
    setSaved(false)
    setContact((c) => ({ ...c, [field]: event.target.value }))
  }

  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      // The public record first. If the private one fails, the visible part
      // of the change has still landed and the error says what is missing -
      // better than a half-save that looks like no save.
      await updateRestaurant(restaurant.id, form)
      await saveRestaurantContact(restaurant.id, contact)
      setSaved(true)
      onChanged?.()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const guestLink = publicTenantUrl(restaurant.subdomain, '/customer')

  return (
    <div className="space-y-6">
      <section>
        <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
          Open it
        </h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <LaunchLink to={tenantUrl(restaurant.subdomain, '/')} label="Front door" />
          <LaunchLink to={tenantUrl(restaurant.subdomain, '/customer/3')} label="Guest menu" />
          <LaunchLink to={tenantUrl(restaurant.subdomain, '/manager')} label="Manager floor" />
          <LaunchLink to={tenantUrl(restaurant.subdomain, '/kitchen')} label="Kitchen pass" />
        </div>

        <div className="mt-3">
          <p className="text-[12px] text-ink-faint">
            The address for their QR stickers — always the live domain, never
            whatever this page is being served from:
          </p>
          <CopyableLink link={guestLink} label="Copy QR link" />
        </div>
      </section>

      <form onSubmit={save} className="space-y-4 border-t border-line pt-6" noValidate>
        <h4 className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
          Who they are
        </h4>

        <Field label="Owner's name">
          <input
            value={contact.ownerName}
            onChange={setContactField('ownerName')}
            placeholder={loadingContact ? 'Loading…' : 'e.g. Rakesh Patel'}
            autoCapitalize="words"
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Email">
            <input
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck="false"
              value={contact.email}
              onChange={setContactField('email')}
              placeholder="them@theirrestaurant.co.uk"
              className={inputClass}
            />
          </Field>

          <Field label="Phone">
            <input
              type="tel"
              inputMode="tel"
              value={contact.phone}
              onChange={setContactField('phone')}
              placeholder="07700 900123"
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Notes" hint="Anything you want to remember about them">
          <textarea
            rows={2}
            value={contact.notes}
            onChange={setContactField('notes')}
            placeholder="Opens Tuesdays. Prefers a call to an email."
            className={`${inputClass} min-h-[64px] resize-y py-2.5`}
          />
        </Field>

        <p className="text-[12px] leading-relaxed text-ink-faint">
          These four are yours alone. They are stored apart from the
          restaurant&rsquo;s public record, so nothing here reaches a guest or
          a staff screen.
        </p>

        <h4 className="border-t border-line pt-5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
          The restaurant
        </h4>

        <Field label="Name">
          <input required value={form.name} onChange={set('name')} className={inputClass} />
        </Field>

        <Field label="Tagline">
          <input value={form.tagline} onChange={set('tagline')} className={inputClass} />
        </Field>

        <Field
          label="Subdomain"
          hint="Fixed. It is the document id and the address on every printed QR code, so changing it is a migration rather than an edit."
        >
          <input
            readOnly
            disabled
            value={`${restaurant.subdomain}.happytable.co.uk`}
            className={`${inputClass} opacity-60`}
          />
        </Field>

        <Field
          label="Their own domain"
          hint="Only once they have pointed it at us, or the app will answer on an address that does not resolve."
        >
          <input
            value={form.customDomain}
            onChange={set('customDomain')}
            placeholder="feastindia.co.uk"
            autoCapitalize="none"
            spellCheck="false"
            className={inputClass}
          />
        </Field>

        <Field
          label="Status"
          hint={
            form.status === 'suspended'
              ? 'Suspended: guests and staff both get a plain “not taking orders” screen. Their data is untouched.'
              : 'Active: the restaurant is open to guests and staff.'
          }
        >
          <select value={form.status} onChange={set('status')} className={inputClass}>
            {STATUSES.map((status) => (
              <option key={status.id} value={status.id}>
                {status.label}
              </option>
            ))}
          </select>
        </Field>

        {/* Stuck to the bottom of the scroll, not sitting at the end of it.
            This panel is taller than the sheet, so Save used to be below the
            fold with the quick links, the QR line and five fields above it.
            From the outside that looks like a form you are not allowed to
            change rather than one whose button you have not reached.

            The banners travel with it, and that is the second half of the
            same lesson. They used to sit at the end of the form - which is
            BELOW the sticky button - so pressing Save and being refused
            looked identical to pressing Save and nothing happening. Twice
            now, on two screens, the thing that was broken was that nobody
            could read the explanation. */}
        <div className="sticky bottom-0 -mx-5 space-y-2 border-t border-line bg-canvas/95 px-5 py-3 backdrop-blur">
          <Banner tone="bad" onDismiss={() => setError(null)}>
            {error}
          </Banner>
          {saved && <Banner tone="good">Saved.</Banner>}

          <Button type="submit" full disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      <section className="border-t border-line pt-6">
        <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-ink-faint">
          Owner
        </h4>
        <p className="text-[13px] text-ink-soft">
          {restaurant.ownerEmail || <span className="text-ink-faint">Not recorded</span>}
        </p>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-faint">
          Staff are managed by the restaurant itself, under People on their own
          manager screen. Nobody here can read or set a password — the owner
          sets theirs from the link they were emailed, and so does everyone
          they hire.
        </p>
      </section>
    </div>
  )
}

function StaffManager({ restaurant, onChanged }) {
  const [staff, setStaff] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [resetting, setResetting] = useState(null)
  const [form, setForm] = useState({
    name: '',
    role: 'waiter',
    email: '',
    password: '',
  })

  const triggerReset = async (person) => {
    setResetting(person.id)
    setError(null)
    try {
      await sendPasswordReset(person.email)
      setNotice(`Sent password reset email to ${person.email}.`)
    } catch (err) {
      setError(err)
    } finally {
      setResetting(null)
    }
  }

  const load = () => {
    let alive = true
    setLoading(true)
    fetchRestaurantStaff(restaurant.id)
      .then((rows) => {
        if (alive) {
          setStaff(rows)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (alive) {
          setError(err)
          setLoading(false)
        }
      })
    return () => {
      alive = false
    }
  }

  useEffect(() => {
    return load()
  }, [restaurant.id])

  const set = (field) => (event) => {
    setError(null)
    setForm((f) => ({ ...f, [field]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await addStaff({
        restaurantId: restaurant.id,
        name: form.name,
        role: form.role,
        email: form.email,
        password: form.password,
      })
      setNotice(`Created ${form.role} login for ${form.name.trim()} (${form.email.trim()}).`)
      setForm({ name: '', role: 'waiter', email: '', password: '' })
      setAdding(false)
      load()
      onChanged?.()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[16px] font-semibold text-ink">Staff Logins</h3>
          <p className="text-[12px] text-ink-faint">
            Manage owner and employee logins for {restaurant.name}
          </p>
        </div>
        {!adding && (
          <Button size="sm" onClick={() => setAdding(true)}>
            + Add Staff Login
          </Button>
        )}
      </div>

      {notice && (
        <Banner tone="good" onDismiss={() => setNotice(null)}>
          {notice}
        </Banner>
      )}

      {error && (
        <Banner tone="bad" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      )}

      {adding && (
        <form
          onSubmit={submit}
          className="space-y-3.5 rounded-card border border-line bg-sunken p-4"
          noValidate
        >
          <div className="flex items-center justify-between border-b border-line pb-2.5">
            <span className="text-[13px] font-semibold text-ink">New Employee or Owner Login</span>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="text-[12px] text-ink-faint hover:text-ink"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Full Name">
              <input
                required
                autoFocus
                value={form.name}
                onChange={set('name')}
                placeholder="Simran Kaur"
                className={inputClass}
              />
            </Field>

            <Field label="Role">
              <select value={form.role} onChange={set('role')} className={inputClass}>
                <option value="owner">Owner (Full control & takings)</option>
                <option value="manager">Manager (Floor, menu & billing)</option>
                <option value="waiter">Waiter (Floor & seating)</option>
                <option value="kitchen">Kitchen (Pass & 86 list)</option>
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Email Address">
              <input
                required
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="simran@restaurant.co.uk"
                className={inputClass}
              />
            </Field>

            <Field label="Password" hint="At least 8 characters">
              <PasswordField
                required
                value={form.password}
                onChange={set('password')}
                placeholder="••••••••"
              />
            </Field>
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? 'Creating Login…' : 'Create Login'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="quiet"
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-8 text-center">
          <Spinner label="Loading staff…" />
        </div>
      ) : staff && staff.length > 0 ? (
        <div className="divide-y divide-line rounded-card border border-line bg-surface">
          {staff.map((person) => (
            <div
              key={person.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-[14px] font-semibold text-ink">
                  {person.name}{' '}
                  <span className="ml-1.5 rounded-pill bg-sunken px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-ink-soft">
                    {roleLabel(person.role)}
                  </span>
                </p>
                {/* An address, or the username behind an account that has
                    none. Reading `email` directly left the line blank for a
                    waiter who signs in with a name and a PIN. */}
                <p className="text-[12.5px] text-ink-faint">{signInHandle(person)}</p>
              </div>
              <div className="flex items-center gap-2">
                {/* Nothing to email, so nothing to offer. A PIN is reset from
                    the restaurant's own People screen, by somebody who is
                    standing next to the person who needs it. */}
                {person.email && (
                  <Button
                    size="sm"
                    variant="quiet"
                    disabled={resetting === person.id}
                    onClick={() => triggerReset(person)}
                  >
                    {resetting === person.id ? 'Sending…' : 'Send reset link'}
                  </Button>
                )}
                <span className="rounded-pill bg-state-ready-bg px-2.5 py-0.5 text-[11px] font-semibold text-state-ready">
                  Active
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-card border border-line bg-sunken p-6 text-center text-[13px] text-ink-faint">
          No staff logins created yet for this restaurant.
          Click “+ Add Staff Login” above to create an owner or employee login.
        </div>
      )}
    </div>
  )
}

function LaunchLink({ to, label }) {
  return (
    <a
      href={to}
      className="rounded-control border border-line-strong bg-raised px-3 py-2.5 text-center text-[12.5px] font-semibold text-ink-soft transition-colors hover:text-ink"
    >
      {label}
    </a>
  )
}
