import { expect } from "@playwright/test";
import { http, HttpResponse } from "msw";
import { gifLimit, klipyBaseUrl } from "@/constants";
import { test } from "@/test/browser/fixtures";
import { getGifs, testLayout } from "@/test/browser/shared";
import { getTabKey } from "@/test/browser/utils";
import { mockedTrendingResponse } from "@/test/api/klipy/mocks/trendingResponse";
import { klipyTrendingHandler } from "@/test/api/klipy";

test("initial render", async ({ page, baseUrl }) => {
  await page.goto(baseUrl);

  await testLayout(page);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toBeEmpty();

  const gifs = await getGifs(page);
  await expect(gifs).toHaveCount(gifLimit);
});

test("scrolling to load more gifs", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  requestInterceptor.use(
    klipyTrendingHandler(200, mockedTrendingResponse, { delay: 200 }),
  );

  await page.goto(baseUrl);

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

test("keeps loading until the screen is filled", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  const batchSize = 5;
  requestInterceptor.use(
    klipyTrendingHandler(200, {
      ...mockedTrendingResponse,
      data: {
        ...mockedTrendingResponse.data,
        data: mockedTrendingResponse.data.data.slice(0, batchSize),
      },
    }),
  );

  await page.goto(baseUrl);

  const gifs = await getGifs(page);
  const lastGifIsBelowScreen = () =>
    gifs
      .last()
      .evaluate(
        (element) => element.getBoundingClientRect().top > window.innerHeight,
      );
  await expect.poll(lastGifIsBelowScreen).toBe(true);

  // Loading stops by itself once the end is far enough below the screen
  await expect(page.getByRole("progressbar")).not.toBeVisible();
  await page.waitForTimeout(500);
  const count = await gifs.count();
  expect(count).toBeGreaterThan(batchSize * 2);
  await page.waitForTimeout(500);
  await expect(gifs).toHaveCount(count);
});

test("a failed load is not retried automatically", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  let failedRequests = 0;
  requestInterceptor.use(
    http.get(`${klipyBaseUrl}/:apiKey/gifs/trending`, ({ request }) => {
      if (new URL(request.url).searchParams.has("page")) {
        failedRequests++;
        return new HttpResponse(null, { status: 500 });
      }

      // Too few to fill the screen, so the loader stays visible
      return HttpResponse.json({
        ...mockedTrendingResponse,
        data: {
          ...mockedTrendingResponse.data,
          data: mockedTrendingResponse.data.data.slice(0, 5),
        },
      });
    }),
  );

  await page.goto(baseUrl);

  await expect(page.getByText("Failed to load more!")).toBeVisible();
  await page.waitForTimeout(500);
  expect(failedRequests).toBe(1);
});

test("handle error on scroll", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  requestInterceptor.use(klipyTrendingHandler(200, mockedTrendingResponse));

  await page.goto(baseUrl);

  const gifs = await getGifs(page);
  await expect(gifs).toHaveCount(gifLimit);

  requestInterceptor.use(klipyTrendingHandler(500, undefined, { delay: 200 }));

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
  await page.goto(baseUrl);

  const gifs = await getGifs(page);
  const firstGif = gifs.first();

  await firstGif.click();

  const clipboard = page.getByRole("button", {
    name: "Copy gif share link to clipboard",
  });

  const shareRequest = page.waitForRequest(
    (request) => !!request.headers()["next-action"],
  );

  await clipboard.click();

  await expect(page.getByText("Copied!")).toBeVisible();
  await shareRequest;

  // https://github.com/microsoft/playwright/issues/34307
  if (!(browserName === "webkit" && process.env.CI)) {
    const clipboardText = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    expect(clipboardText).toContain(
      mockedTrendingResponse.data.data[0].file.md.gif.url,
    );
  }
});

test("a failed copy shows an error and does not register a share", async ({
  page,
  baseUrl,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () => Promise.reject(new Error("Permission denied")),
    });
  });

  // Shares are registered through a Server Action, a POST with this header
  const serverActionRequests: string[] = [];
  page.on("request", (request) => {
    if (request.headers()["next-action"]) {
      serverActionRequests.push(request.url());
    }
  });

  await page.goto(baseUrl);

  const gifs = await getGifs(page);
  await gifs.first().click();

  await page
    .getByRole("button", { name: "Copy gif share link to clipboard" })
    .click();

  await expect(page.getByText("Couldn't copy")).toBeVisible();
  await expect(page.getByText("Copied!")).not.toBeVisible();
  expect(serverActionRequests).toHaveLength(0);
});

test("searching for gifs", async ({ page, baseUrl }) => {
  await page.goto(baseUrl);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await searchInput.fill("cats");

  const searchButton = page.getByRole("button", { name: "Search" });
  await searchButton.click();

  await expect(page).toHaveURL(`${baseUrl}/search/cats`);
});

test("keyboard navigation of gifs", async ({ page, baseUrl, browserName }) => {
  await page.goto(baseUrl);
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
      mockedTrendingResponse.data.data[1].file.md.gif.url,
    );
  }
});

test("keyboard navigation of searching for gifs", async ({
  page,
  baseUrl,
  browserName,
}) => {
  await page.goto(baseUrl);
  const tabKey = getTabKey(browserName);

  const searchInput = page.getByRole("textbox", { name: "search" });
  await expect(searchInput).toBeFocused();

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

test("gif that fails to load does not stay blurred", async ({
  page,
  baseUrl,
}) => {
  const failingGif = mockedTrendingResponse.data.data[0];
  await page.route(failingGif.file.xs.gif.url, (route) =>
    route.fulfill({ status: 404 }),
  );

  await page.goto(baseUrl);

  const gifs = await getGifs(page);
  const firstGif = gifs.first();

  await expect(firstGif.locator('img[src^="data:"]')).toBeHidden();
  await expect(
    firstGif.locator(`img[src="${failingGif.file.xs.gif.url}"]`),
  ).toBeVisible();
});

test("tiles reserve their final size before the images load", async ({
  page,
  baseUrl,
  requestInterceptor,
}) => {
  const [firstGif, ...otherGifs] = mockedTrendingResponse.data.data;
  const blurUrl = "https://static.klipy.com/blur.gif";

  requestInterceptor.use(
    klipyTrendingHandler(200, {
      ...mockedTrendingResponse,
      data: {
        ...mockedTrendingResponse.data,
        data: [{ ...firstGif, blur_preview: blurUrl }, ...otherGifs],
      },
    }),
  );

  let releaseImages = () => {};
  const imagesReleased = new Promise<void>((resolve) => {
    releaseImages = resolve;
  });
  const onePixelGif = Buffer.from(
    "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    "base64",
  );
  for (const url of [blurUrl, firstGif.file.xs.gif.url]) {
    await page.route(url, async (route) => {
      await imagesReleased;
      await route.fulfill({ contentType: "image/gif", body: onePixelGif });
    });
  }

  // The held images also hold the load event
  await page.goto(baseUrl, { waitUntil: "commit" });

  const tile = (await getGifs(page)).first();
  const blurImage = tile.locator(`img[src="${blurUrl}"]`);
  const image = tile.locator(`img[src="${firstGif.file.xs.gif.url}"]`);

  const { width, height } = firstGif.file.md.gif;
  await expect(blurImage).toBeVisible();
  const reserved = await blurImage.boundingBox();
  expect(reserved?.height).toBeCloseTo(200, 0);
  expect(reserved?.width).toBeCloseTo((200 * width) / height, 0);

  releaseImages();

  await expect(image).toBeVisible();
  const loaded = await image.boundingBox();
  expect(loaded?.width).toBeCloseTo(reserved?.width ?? 0, 0);
  expect(loaded?.height).toBeCloseTo(reserved?.height ?? 0, 0);
});
