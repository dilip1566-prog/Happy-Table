/**
 * Initialize a clean restaurant document and structure in Firebase Firestore.
 *
 * Usage:
 *   node scripts/createInitialRestaurant.js
 *
 * Creates the restaurant record, 20 tables, config (inventory & permissions),
 * and starter menu in Firestore.
 * DOES NOT create any dummy or hardcoded staff credentials.
 * The Super Admin creates the Owner login, and the Owner (or Super Admin) creates
 * employee logins through the app.
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initializeApp } from 'firebase/app'
import { getFirestore, doc, setDoc, writeBatch } from 'firebase/firestore'
import { STARTER_CATEGORIES, STARTER_MENU } from '../src/lib/starterMenu.js'
import { DEFAULT_ROLE_PERMISSIONS } from '../src/auth/permissions.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

function loadEnv() {
  const env = {}
  try {
    const raw = readFileSync(resolve(root, '.env'), 'utf8')
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, '').trim()
    }
  } catch (err) {
    console.error('Failed to read .env:', err.message)
  }
  return env
}

const env = loadEnv()
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

if (!config.projectId) {
  console.error('VITE_FIREBASE_PROJECT_ID is missing in .env')
  process.exit(1)
}

const app = initializeApp(config)
const db = getFirestore(app)

const RESTAURANT_SLUG = process.argv[2] || 'bobbys'
const RESTAURANT_NAME = process.argv[3] || "Bobby's"
const TAGLINE = 'Vegetarian Indian kitchen'
const TABLES_COUNT = 20

async function main() {
  console.log(`Creating restaurant database item "${RESTAURANT_SLUG}" in project: ${config.projectId}...`)

  // 1. Restaurant document
  const restRef = doc(db, 'restaurants', RESTAURANT_SLUG)
  await setDoc(
    restRef,
    {
      name: RESTAURANT_NAME,
      subdomain: RESTAURANT_SLUG,
      tagline: TAGLINE,
      status: 'active',
      currency: 'GBP',
      categories: STARTER_CATEGORIES,
      createdAt: new Date(),
    },
    { merge: true }
  )
  console.log(`✓ Created restaurant document: restaurants/${RESTAURANT_SLUG}`)

  // 2. Config documents
  await setDoc(doc(db, 'restaurants', RESTAURANT_SLUG, 'config', 'inventory'), {
    sold_out_items: [],
  }, { merge: true })

  await setDoc(doc(db, 'restaurants', RESTAURANT_SLUG, 'config', 'access'), {
    rolePermissions: DEFAULT_ROLE_PERMISSIONS,
  }, { merge: true })
  console.log('✓ Initialized config: inventory and permissions')

  // 3. Tables (1..TABLES_COUNT)
  const batch = writeBatch(db)
  for (let n = 1; n <= TABLES_COUNT; n++) {
    const tableRef = doc(db, 'restaurants', RESTAURANT_SLUG, 'tables', String(n))
    batch.set(tableRef, {
      table_number: n,
      status: 'available',
      session_id: null,
      seats: n <= 6 ? 2 : n <= 14 ? 4 : 6,
    }, { merge: true })
  }
  await batch.commit()
  console.log(`✓ Initialized ${TABLES_COUNT} tables`)

  // 4. Starter Menu
  const menuBatch = writeBatch(db)
  let no = 1
  for (const item of STARTER_MENU) {
    const dishId = `m${String(no).padStart(3, '0')}`
    const itemRef = doc(db, 'restaurants', RESTAURANT_SLUG, 'menuItems', dishId)
    menuBatch.set(itemRef, {
      id: dishId,
      no,
      name: item.name,
      description: item.description,
      price: item.price,
      category: item.category,
      diet: item.diet,
      nuts: item.nuts,
      isNew: false,
    }, { merge: true })
    no++
  }
  await menuBatch.commit()
  console.log(`✓ Seeded ${STARTER_MENU.length} initial menu items`)

  console.log('\nDone! No staff login credentials were created.')
  console.log('The Super Admin can now sign in at /admin/login, create the Owner login,')
  console.log('and create employee logins directly from the Super Admin dashboard (or Owner can create them under /manager/people).')
  process.exit(0)
}

main().catch((err) => {
  console.error('Error:', err)
  process.exit(1)
})
