import { expect, test } from "@playwright/test";
import { getSampleRecord } from "@frontend/lib/sampleRecords.ts";

test.use({
  viewport: { width: 390, height: 844 },
  geolocation: { latitude: 43.09, longitude: -73.79 },
  permissions: ["geolocation"],
});

test("edit a record location and reopen its saved coordinates", async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(90_000);
  const login = await request.post(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key",
    {
      data: {
        email: "admin@example.com",
        password: "password123",
        returnSecureToken: true,
      },
    },
  );
  expect(login.ok()).toBeTruthy();
  const { idToken } = await login.json();
  const sample = getSampleRecord("maple-ln");
  if (!sample) throw new Error("Missing maple-ln test record");
  const created = await request.post("/api/trpc/records.create", {
    headers: { Authorization: `Bearer ${idToken}` },
    data: { ...sample, address: "62 Phila St", treeNumber: 1, treeCount: 1 },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const {
    result: { data: record },
  } = await created.json();

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto(`/records/${record.id}/edit`);
  await expect(page.getByLabel("Saved pin map preview")).toBeVisible();
  await page.getByRole("button", { name: "Move pin", exact: true }).click();
  await expect(page.getByText("Before", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("move-pin.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeDisabled();

  await page.getByLabel("Address *", { exact: true }).click();
  await page.getByRole("searchbox").fill("115 Union Ave");
  await page
    .getByRole("button", { name: "Use '115 Union Ave'", exact: true })
    .click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByText("Place the pin on the exact planting spot", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("pin-required.png") });

  await page
    .getByRole("button", { name: "Pin the exact planting spot", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Center map on my location", exact: true })
    .click();
  await expect(
    page.getByText("43.090000, -73.790000", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Use this spot", exact: true })
    .click();
  await expect(page.getByLabel("Saved pin map preview")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/records/${record.id}$`));
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Address *", { exact: true })).toHaveValue(
    "115 Union Ave, Saratoga Springs, NY",
  );
  await page.getByRole("button", { name: "Move pin", exact: true }).click();
  await expect(
    page.getByText("43.090000, -73.790000", { exact: true }),
  ).toBeVisible();
});
