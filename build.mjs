import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const catalog = JSON.parse(readFileSync('catalog.json', 'utf8'));
const contact = 'contact@stigmat.eu';
const instagramHandle = 'stigmat.eu';
const instagramUrl = `https://www.instagram.com/${instagramHandle}/`;
const siteUrl = `https://${readFileSync('CNAME', 'utf8').trim()}/`;
const absoluteUrl = path => new URL(path, siteUrl).href;
const currencyCode = 'EUR';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode, maximumFractionDigits: 2, minimumFractionDigits: 0 });
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function page({ title, description, type, base, content, url, image, structuredData }) {
  const version = type === 'catalog' ? '?v=landscape-scroll' : '?v=transparent-header';
  const home = base || "./";
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': structuredData }, null, 2).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${type === 'catalog' && image ? '  <link rel="preload" as="image" href="assets/hero-poster.webp" fetchpriority="high">\n' : ''}  <meta name="theme-color" content="#ffffff">
  <meta name="description" content="${escape(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <title>${escape(title)}</title>
  <link rel="canonical" href="${escape(url)}">
  <meta property="og:site_name" content="STIGMAT">
  <meta property="og:type" content="${type === 'product' ? 'product' : 'website'}">
  <meta property="og:url" content="${escape(url)}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
${image ? `  <meta property="og:image" content="${escape(absoluteUrl(mediaUrl(image)))}">
  <meta property="og:image:alt" content="${escape(image.alt)}">
  <meta name="twitter:card" content="summary_large_image">
` : ''}  <script type="application/ld+json">${jsonLd}</script>
  <link rel="icon" href="${base}assets/favicon.ico" type="image/x-icon">
  <link rel="stylesheet" href="${base}assets/stigmat.css${version}">
  <link rel="stylesheet" href="${base}assets/landing.css${version}">
  <script src="${base}assets/landing.js${version}" defer></script>
</head>
<body data-page="${type}">
  <a class="skip-link" href="#MainContent">Skip to content</a>
  <header class="header">
${type === 'product' ? `    <a class="icon" href="${home}#catalog" aria-label="Back to collection">‹</a>\n` : ''}    <div class="brand"><a href="${home}" aria-label="STIGMAT home"><img src="${base}assets/logo.svg" alt="STIGMAT" width="1034" height="242"></a></div>
  </header>
  <main id="MainContent" tabindex="-1">
${content}
  </main>
  <footer id="footer">
    <a href="${instagramUrl}" target="_blank" rel="noopener">CONTACT</a>
    <span>© ${Math.max(2027, new Date().getFullYear())} STIGMAT</span>
    <button type="button" data-policy>INFORMATION</button>
  </footer>
  <dialog id="policy" aria-labelledby="policy-title">
    <button type="button" class="icon" data-close-policy aria-label="Close information">×</button>
    <h2 id="policy-title">STIGMAT</h2>
    <p>For product details, availability and collaborations:<br><a class="instagram-handle" href="${instagramUrl}" target="_blank" rel="noopener">@${instagramHandle}</a></p>
  </dialog>
</body>
</html>
`;
}

const ids = new Set();
for (const product of catalog) {
  const { id, media } = product;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) {
    throw new Error(`Invalid or duplicate product ID: ${id}`);
  }
  ids.add(id);
  if (!media.length || media[0].type === 'video') {
    throw new Error(`Provide a cover photo for ${id}`);
  }
  if (!product.customOrderUrl && !product.sizes?.length) {
    throw new Error(`Provide at least one size for email orders for ${id}`);
  }
  for (const item of media) {
    if (!existsSync(`assets/${item.file}`)) throw new Error(`Missing media: ${item.file}`);
  }
}

function mediaUrl(item, base = '') {
  return `${base}assets/${item.file.split('/').map(encodeURIComponent).join('/')}`;
}

function productPath(product) {
  return `products/${product.id}/`;
}

function renderProductName(product) {
  return `<strong>${escape(product.name)}</strong>`;
}

function renderCard(product) {
  const cover = product.media[0];
  const previews = [480, 1000].map(width => [`assets/products/${product.id}-${width}.webp`, width]);
  const responsive = previews.every(([file]) => existsSync(file))
    ? ` srcset="${previews.map(([file, width]) => `${file} ${width}w`).join(', ')}" sizes="(max-width: 700px) 50vw, min(32vw, 500px)"`
    : '';
  return `      <a class="card" href="${productPath(product)}" aria-label="View ${escape(product.name)}">
        <div class="card-image"><img src="${mediaUrl(cover)}"${responsive} alt="${escape(cover.alt)}" loading="lazy" decoding="async" fetchpriority="low"></div>
        <span class="card-name">${renderProductName(product)}</span>
${product.price != null ? `        <span class="card-price">${currency.format(product.price)}</span>\n` : ''}      </a>`;
}

function renderMedia(item, index) {
  const src = mediaUrl(item, '../../');
  if (item.type === 'video') {
    return `<video class="product-video" src="${src}" aria-label="${escape(item.alt)}" controls playsinline preload="metadata"></video>`;
  }
  const style = item.portrait ? 'product-image product-image--portrait' : 'product-image';
  return `<img class="${style}" src="${src}" alt="${escape(item.alt)}" loading="${index < 2 ? 'eager' : 'lazy'}">`;
}

function renderProduct(product) {
  const measurements = product.measurements?.map(row =>
    Object.entries(row).map(([label, value]) => escape(label + ' ' + value)).join(' ')
  );
  const action = product.inStock ? 'Order' : 'Pre-order';
  const orderLabel = product.madeToOrder && !product.inStock ? 'PREORDER' : 'ORDER NOW';
  const subject = `${action}: ${product.name}`;
  const sizes = product.sizes ?? [];
  const body = `I would like to ${action.toLowerCase()} ${product.name}.\nSize: ${sizes[0] ?? ''}`;
  const preorder = `mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const options = sizes.map((size, index) => `          <label class="variant-option"><input type="radio" name="size" value="${escape(size)}"${index === 0 ? ' checked' : ''}><span><span>${escape(size)}</span></span></label>`);
  return `    <div class="full-product" id="full-product">
      <div class="gallery-wrap">
        <div class="full-gallery" id="product-gallery" role="region" tabindex="0" aria-label="Product media — swipe or use arrow keys">
          ${product.media.map(renderMedia).join('\n          ')}
        </div>
        <div class="gallery-controls" id="gallery-controls" hidden>
          <button type="button" data-gallery="-1" aria-label="Previous slide">‹</button>
          <span id="gallery-position" aria-live="polite"></span>
          <button type="button" data-gallery="1" aria-label="Next slide">›</button>
        </div>
      </div>
      <article class="full-copy">
        <div class="product-description">
          <h1>${renderProductName(product)}</h1>
          ${product.description.split('\n\n').map(paragraph => `<p>${escape(paragraph)}</p>`).join('\n          ')}
          ${product.specifications?.length ? `<p>${product.specifications.map(escape).join('<br>')}</p>` : ''}
          ${measurements?.length ? `<p>${measurements.join('<br>')}</p>` : ''}
          ${product.inStock ? '<p>IN STOCK</p>' : product.madeToOrder ? '<p>CUSTOM ORDER</p>' : ''}
        </div>
        <div id="product-form" data-product="${escape(product.name)}">
${options.length ? `          <fieldset class="variant-options">
            <legend class="sr-only">Size</legend>
${options.join('\n')}
          </fieldset>\n` : ''}          <a class="solid-button product-buy" id="product-add" aria-describedby="shipping-note" href="${escape(product.customOrderUrl ?? preorder)}"${product.customOrderUrl ? ' target="_blank" rel="noopener"' : ''}>
            <span>${product.customOrderUrl ? orderLabel : action.toUpperCase()}</span>${product.price != null ? `<span>${currency.format(product.price)}</span>` : ''}
          </a>
          <small id="shipping-note">${product.inStock ? '' : 'Preorder: '}Ships in 2 weeks</small>
        </div>
      </article>
    </div>`;
}

const firstProduct = catalog[0];
const organization = {
  '@type': 'Organization',
  '@id': absoluteUrl('#organization'),
  name: 'STIGMAT',
  url: siteUrl,
  logo: absoluteUrl('assets/logo.svg'),
  sameAs: [instagramUrl]
};
const website = {
  '@type': 'WebSite',
  '@id': absoluteUrl('#website'),
  name: 'STIGMAT',
  url: siteUrl,
  inLanguage: 'en',
  publisher: { '@id': organization['@id'] }
};
const hero = firstProduct ? `    <script>
      try {
        if (sessionStorage.getItem('stigmat.introCollapsed') === '1') document.documentElement.classList.add('intro-collapsed');
      } catch {}
    </script>
    <button class="intro-toggle icon" type="button" aria-controls="intro" aria-expanded="true" aria-label="Collapse intro" hidden>›</button>
    <a class="hero" id="intro" href="${productPath(firstProduct)}" aria-label="View ${escape(firstProduct.name)}">
      <span class="hero-media">
        <img class="hero-poster" src="assets/hero-poster.webp" width="1920" height="1080" alt="" fetchpriority="high">
        <video data-src="assets/intro-wide.mp4" data-small="assets/intro-small.mp4"
             preload="none" muted loop playsinline disablepictureinpicture disableremoteplayback aria-hidden="true"></video>
      </span>
    </a>
` : '';

writeFileSync('index.html', page({
  title: 'STIGMAT | Official Website',
  description: 'Explore handcrafted black leather accessories by STIGMAT, including LOWLINE Medium shoulder bags and the Pony Hair Leather Bifold Wallet.',
  type: 'catalog',
  base: '',
  url: siteUrl,
  image: firstProduct?.media[0],
  structuredData: [organization, website],
  content: `${hero}    <div id="catalog">
      <h1 class="sr-only">STIGMAT leather shoulder bags and wallets</h1>
      <div class="catalog-controls">
        <button class="icon" type="button" id="back" aria-controls="grid" aria-label="Show 2 products per row">+</button>
      </div>
      <div class="grid" id="grid">
${catalog.map(renderCard).join('\n')}
      </div>
    </div>`
}));

for (const product of catalog) {
  const directory = `products/${product.id}`;
  const url = absoluteUrl(productPath(product));
  const description = product.description.replace(/\s+/g, ' ').trim();
  const productData = {
    '@type': 'Product',
    '@id': `${url}#product`,
    url,
    name: product.name,
    description,
    image: product.media.filter(item => item.type !== 'video').map(item => absoluteUrl(mediaUrl(item))),
    brand: { '@id': organization['@id'] },
    size: product.sizes?.length === 1 ? product.sizes[0] : undefined,
    additionalProperty: [
      ...(product.specifications ?? []),
      ...(product.measurements ?? []).flatMap(row =>
        Object.entries(row).map(([label, value]) => label + ': ' + value)
      )
    ].map(specification => {
      const separator = specification.indexOf(':');
      return {
        '@type': 'PropertyValue',
        name: specification.slice(0, separator).trim(),
        value: specification.slice(separator + 1).trim()
      };
    }),
    offers: product.price != null ? {
      '@type': 'Offer',
      url,
      price: product.price,
      priceCurrency: currencyCode,
      availability: product.inStock ? 'https://schema.org/InStock' : undefined,
      seller: { '@id': organization['@id'] }
    } : undefined
  };
  mkdirSync(directory, { recursive: true });
  writeFileSync(`${directory}/index.html`, page({
    title: product.seoTitle ?? `${product.name} | STIGMAT`,
    description: product.seoDescription ?? description,
    type: 'product',
    base: '../../',
    url,
    image: product.media[0],
    structuredData: [organization, productData],
    content: renderProduct(product)
  }));
}

const sitemapEntries = [
  { url: siteUrl, images: catalog.map(product => product.media[0]) },
  ...catalog.map(product => ({
    url: absoluteUrl(productPath(product)),
    images: product.media.filter(item => item.type !== 'video')
  }))
];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapEntries.map(({ url, images }) => `  <url>
    <loc>${escape(url)}</loc>
${images.map(item => `    <image:image><image:loc>${escape(absoluteUrl(mediaUrl(item)))}</image:loc></image:image>`).join('\n')}
  </url>`).join('\n')}
</urlset>
`);
writeFileSync('robots.txt', `User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

Sitemap: ${absoluteUrl('sitemap.xml')}
`);
