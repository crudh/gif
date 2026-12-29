import { expect } from "@playwright/test";
import { gifLimit } from "@/constants";
import { test } from "@/test/browser/fixtures";
import { getGifs, testLayout } from "@/test/browser/shared";
import { getTabKey } from "@/test/browser/utils";
import { klipySearchHandler } from "@/test/api/klipy";
import { mockedSearchResponse } from "@/test/api/klipy/mocks/searchResponse";
import { klipyBaseUrl } from "@/constants";
import { HttpResponse, http } from "msw";

test("initial render", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/search/dog`);

  await testLayout(page);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toHaveValue("dog");

  const gifs = await getGifs(page);
  await expect(gifs).toHaveCount(gifLimit);
});

test("scrolling to load more gifs", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  requestInterceptor.use(
    klipySearchHandler(200, mockedSearchResponse, { delay: 200 }),
  );

  await page.goto(`${baseUrl}/search/dog`);

  const gifs = await getGifs(page);
  await expect(gifs).toHaveCount(gifLimit);

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });

  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByRole("progressbar")).not.toBeVisible();
  await expect(page.getByText("Failed to load more!")).not.toBeVisible();

  await expect(gifs).toHaveCount(gifLimit * 2);
});

test("handle error on scroll", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  requestInterceptor.use(klipySearchHandler(200, mockedSearchResponse));

  await page.goto(`${baseUrl}/search/dog`);

  const gifs = await getGifs(page);
  await expect(gifs).toHaveCount(gifLimit);

  requestInterceptor.use(klipySearchHandler(500, undefined, { delay: 200 }));

  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });

  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByRole("progressbar")).not.toBeVisible();

  await expect(page.getByText("Failed to load more!")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toBeVisible();
});

test("selecting a gif and copying the url", async ({
  page,
  baseUrl,
  browserName,
}) => {
  await page.goto(`${baseUrl}/search/dog`);

  const gifs = await getGifs(page);
  const firstGif = gifs.first();

  await firstGif.click();

  const clipboard = page.getByRole("button", {
    name: "Copy gif share link to clipboard",
  });

  await clipboard.click();

  await expect(page.getByText("Copied!")).toBeVisible();

  // https://github.com/microsoft/playwright/issues/34307
  if (!(browserName === "webkit" && process.env.CI)) {
    const clipboardText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    expect(clipboardText).toContain(
      mockedSearchResponse.data.data[0].file.md.gif.url,
    );
  }
});

test("searching for gifs", async ({ page, baseUrl }) => {
  await page.goto(`${baseUrl}/search/dog`);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await searchInput.clear();
  await searchInput.fill("cats");

  const searchButton = page.getByRole("button", { name: "Search" });
  await searchButton.click();

  await expect(page).toHaveURL(`${baseUrl}/search/cats`);
});

test("keyboard navigation of gifs", async ({ page, baseUrl, browserName }) => {
  await page.goto(`${baseUrl}/search/dog`);
  const tabKey = getTabKey(browserName);
  const gifs = await getGifs(page);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toBeFocused();

  await page.keyboard.press(tabKey);

  const searchButton = page.getByRole("button", { name: "Search" });
  await expect(searchButton).toBeFocused();

  await page.keyboard.press(tabKey);

  const firstGif = gifs.first();
  await expect(firstGif).toBeFocused();

  await page.keyboard.press(tabKey);

  const secondGif = gifs.nth(1);
  await expect(secondGif).toBeFocused();

  const clipboard = page.getByRole("button", {
    name: "Copy gif share link to clipboard",
  });
  await expect(clipboard).not.toBeVisible();

  await page.keyboard.press("Enter");

  await expect(secondGif).toBeFocused();
  await expect(clipboard).toBeVisible();
  await expect(clipboard).not.toBeFocused();

  await page.keyboard.press(tabKey);

  await expect(clipboard).toBeFocused();

  await page.keyboard.press("Enter");

  // https://github.com/microsoft/playwright/issues/34307
  if (!(browserName === "webkit" && process.env.CI)) {
    const clipboardText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    expect(clipboardText).toContain(
      mockedSearchResponse.data.data[1].file.md.gif.url,
    );
  }
});

test("keyboard navigation of searching for gifs", async ({
  page,
  baseUrl,
  browserName,
}) => {
  await page.goto(`${baseUrl}/search/dog`);
  const tabKey = getTabKey(browserName);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toBeFocused();
  await searchInput.clear();

  await page.keyboard.insertText("cats");
  await page.keyboard.press(tabKey);

  const searchButton = page.getByRole("button", { name: "Search" });
  await expect(searchButton).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(`${baseUrl}/search/cats`);
});

test("keyboard shortcut to focus search", async ({
  page,
  baseUrl,
  browserName,
}) => {
  await page.goto(`${baseUrl}/search/dog`);
  const tabKey = getTabKey(browserName);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toBeFocused();

  await page.keyboard.press(tabKey);

  await expect(searchInput).not.toBeFocused();

  await page.keyboard.press("ControlOrMeta+k");

  await expect(searchInput).toBeFocused();
});

const specialSearchTerms = [
  "what?",
  "#tbt",
  "on/off",
  "100%",
  "a b",
  "✓ 50% off",
];

for (const term of specialSearchTerms) {
  test(`searching for special characters: ${term}`, async ({
    page,
    baseUrl,
    requestInterceptor,
  }) => {
    const queries: (string | null)[] = [];
    requestInterceptor.use(
      http.get(`${klipyBaseUrl}/:apiKey/gifs/search`, ({ request }) => {
        queries.push(new URL(request.url).searchParams.get("q"));
        return HttpResponse.json(mockedSearchResponse);
      }),
    );

    await page.goto(`${baseUrl}/search/dog`);

    const searchInput = page.getByRole("textbox", { name: "search" });
    await searchInput.clear();
    await searchInput.fill(term);
    await page.getByRole("button", { name: "Search" }).click();

    await expect(page).toHaveURL(
      `${baseUrl}/search/${encodeURIComponent(term)}`,
    );
    await expect(searchInput).toHaveValue(term);
    await expect(await getGifs(page)).toHaveCount(gifLimit);
    expect(queries).toContain(term);
  });
}

test("opening an encoded percent sign url directly", async ({
  page,
  baseUrl,
}) => {
  await page.goto(`${baseUrl}/search/100%25`);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toHaveValue("100%");
  await expect(await getGifs(page)).toHaveCount(gifLimit);
});

test("opening a url with an unencoded percent sign", async ({
  page,
  baseUrl,
}) => {
  await page.goto(`${baseUrl}/search/100%`);

  await expect(page).toHaveURL(`${baseUrl}/search/100%25`);
  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toHaveValue("100%");
  await expect(await getGifs(page)).toHaveCount(gifLimit);
});

test("submitting an empty search does not navigate", async ({
  page,
  baseUrl,
}) => {
  await page.goto(`${baseUrl}/search/dog`);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await searchInput.clear();
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(`${baseUrl}/search/dog`);
});
