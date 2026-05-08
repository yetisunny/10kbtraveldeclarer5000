import { test, expect, type Page } from "@playwright/test";

const email = (process.env.LOGIN_EMAIL ?? "").trim();
const password = (process.env.LOGIN_PASSWORD ?? "").trim();
const headedRun = process.argv.includes("--headed");
const keepBrowserOpen = process.env.KEEP_BROWSER_OPEN === "1";

async function holdBrowserOpenUntilEnter(page: Page) {
  if (process.stdin.isTTY) {
    process.stdout.write(
      "\nKEEP_BROWSER_OPEN=1 — Press Enter in this terminal to close the browser.\n",
    );
    await new Promise<void>((resolve) => {
      process.stdin.resume();
      process.stdin.once("data", () => resolve());
    });
    return;
  }
  await page.pause();
}

/** Recorder often duplicates the trigger click and uses `#cdk-overlay-N` (N changes). Open once, then click "Fiets" inside the open menu only. */
async function selectCategoryFiets(page: Page) {
  const trigger = page.getByRole("button", { name: /Kies een categorie/i });
  await trigger.click();

  const inOpenListbox = page
    .getByRole("listbox")
    .last()
    .getByRole("option", { name: /Fiets/i });

  const inCdk = page
    .locator(".cdk-overlay-container")
    .filter({ has: page.getByRole("option", { name: /Fiets/i }) })
    .getByRole("option", { name: /Fiets/i })
    .first();

  const inPrime = page
    .locator("p-dropdown-menu-item")
    .filter({ hasText: /\bFiets\b/i });

  const choice = inOpenListbox.or(inCdk).or(inPrime).first();
  await expect(choice).toBeVisible({ timeout: 15_000 });
  await choice.scrollIntoViewIfNeeded();
  await choice.click();

  await expect(trigger).toContainText("Fiets", { timeout: 10_000 });
}

test("open app, fill login, submit", async ({ page }) => {
  if (keepBrowserOpen) {
    test.setTimeout(0);
  }

  await page.goto("/");
  await expect(page).toHaveTitle(/Employes/);

  if (!email || !password) {
    console.warn(
      "\nMissing LOGIN_EMAIL / LOGIN_PASSWORD — copy `.env.example` to `.env` and fill in.\n",
    );
    if (headedRun) {
      await new Promise((r) => setTimeout(r, 2500));
    }
    test.skip(
      true,
      "Set LOGIN_EMAIL and LOGIN_PASSWORD in `.env` (see `.env.example`).",
    );
  }

  await page.getByPlaceholder("Vul je e-mailadres in...").fill(email);
  await page.getByPlaceholder("Vul je wachtwoord in...").fill(password);
  await page.locator('button[type="submit"]').click();

  await expect(page.locator('input[type="password"]')).toBeHidden({
    timeout: 30_000,
  });

  //check if the 2FA prompt appears, if so click "Niet nu"

  // await page.getByRole("button", { name: "Niet nu" }).click();
  if (await page.getByRole("button", { name: "Niet nu" }).isVisible()) {
    await page.getByRole("button", { name: "Niet nu" }).click();
  }

  await page.locator("a").filter({ hasText: "Declaraties" }).click();
  await page.getByRole("button", { name: "Nieuw" }).click();
  await selectCategoryFiets(page);

  await page
    .getByRole("textbox", { name: "Beschrijf de declaratie..." })
    .fill("Fiets");
  await page
    .getByRole("textbox", { name: "Beschrijf de declaratie..." })
    .press("Enter");
  await page.getByRole("textbox", { name: "Selecteer een datum..." }).click();
  // now we must insert the current date in te format "dd-mm-yyyy"
  const today = new Date();
  const formattedDate = today.toLocaleDateString("nl-NL");
  await page.keyboard.type(formattedDate);
  //enter the distance  in kilometers
  await page.getByPlaceholder("0").click();
  await page.getByPlaceholder("0").fill("6");
  //press the nog een indienden button
  await page.getByRole("checkbox").check();
  //click indienen
  await page.getByRole("button", { name: "Indienen" }).click();
  //
  await page.getByRole("textbox", { name: "Beschrijf de declaratie..." }).click();
  await page
    .getByRole("textbox", { name: "Beschrijf de declaratie..." })
    .fill("Fiets");
  await page
    .getByRole("textbox", { name: "Beschrijf de declaratie..." })
    .press("Enter");
  await page.getByRole("textbox", { name: "Selecteer een datum..." }).click();
  //fill in the date again, because the form is reset after submitting
  await page.keyboard.type(formattedDate);
  await page.getByPlaceholder("0").click();
  await page.getByPlaceholder("0").fill("6");
  //and click indienen again
  await page.getByRole("button", { name: "Indienen" }).click();
  //check if the declaration appears in the list of declarations
});
