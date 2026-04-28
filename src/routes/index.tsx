import { createFileRoute } from '@tanstack/react-router'

import { createCollection, eq, useLiveQuery } from "@tanstack/react-db";
import {
  queryCollectionOptions,
  parseLoadSubsetOptions,
} from "@tanstack/query-db-collection";
import {
  createBrowserWASQLitePersistence,
  persistedCollectionOptions,
  openBrowserWASQLiteOPFSDatabase,
  BrowserCollectionCoordinator,
} from "@tanstack/browser-db-sqlite-persistence";
import { QueryClient } from "@tanstack/query-core";
import { useMemo } from 'react';
// import { eq, useLiveQuery } from "@tanstack/svelte-db"; 
//
//

type Item = { id: string; label: string };

const queryClient = new QueryClient();

const database = await openBrowserWASQLiteOPFSDatabase({
  databaseName: "repro-bug.sqlite",
});

const coordinator = new BrowserCollectionCoordinator({ dbName: "repro-bug" });

const persistence = createBrowserWASQLitePersistence({
  database,
  coordinator,
});

const itemsCollection = createCollection(
  persistedCollectionOptions<Item, string>({
    id: "repro-items",
    persistence,
    schemaVersion: 1,
    ...queryCollectionOptions({
      queryKey: ["repro-items"],
      queryClient,
      // syncMode "on-demand" is required: it causes the library to call
      // requestEnsureRemoteSubset() with the raw subset options when a
      // .where() predicate is supplied.
      syncMode: "on-demand",
      getKey: (item) => item.id,
      queryFn: async (ctx) => {
        const { limit, where, orderBy } = ctx.meta?.loadSubsetOptions ?? {};
        const { filters } = parseLoadSubsetOptions({ where, orderBy, limit });

        const idFilter = filters.find(
          (f) => f.field.join(".") === "id" && f.operator === "eq",
        );

        if (!idFilter) return [];

        // Return a static item matching the requested id — no network needed.
        return [
          { id: idFilter.value as string, label: `Item ${idFilter.value}` },
        ];
      },
    }),
  }),
);

export const Route = createFileRoute('/')({
  component: RouteComponent,
})

function RouteComponent() {


  const ITEM_ID = "abc-123";

  const query = useLiveQuery((q) =>
    q
      .from({ items: itemsCollection })
      .where(({ items }) => eq(items.id, ITEM_ID))
      .select(({ items }) => items),
  );

  const item = useMemo(() => query.data?.[0], [query]);

  // return <div>Hello "/"!</div>
  return (

    <main className="p-8 space-y-4">
      <h1 className="text-2xl font-bold">Repro: Function object could not be cloned</h1>

      <div className="text-sm text-muted-foreground space-y-1">
        <p>Open this page in <strong>two tabs</strong> to trigger the bug.</p>
        <p>
          The non-leader tab will flood the console with:<br />
          <code className="bg-muted px-1 rounded">
            Failed to ensure remote subset: DOMException: Function object could not
            be cloned.
          </code>
        </p>
      </div>

      <div className="border rounded p-4">
        <p className="text-sm font-medium">Query status: <code>{query.status}</code></p>
        {item ? (
          <p className="text-sm">Result: <code>{JSON.stringify(item)}</code></p>
        ) : (
          <p className="text-sm text-muted-foreground">No result yet.</p>
        )}
      </div>
    </main>
  )
}
