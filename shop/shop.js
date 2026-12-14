// Single-product checkout using the existing PayPal hosted payment pages.
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('checkout-modal');
    const form = document.getElementById('checkout-form');
    const submit = document.getElementById('checkout-submit');
    const status = document.getElementById('payment-status');
    const productName = document.getElementById('checkout-product-name');
    const productInput = document.getElementById('checkout-item-name');
    const priceInput = document.getElementById('checkout-unit-price');
    const image = document.getElementById('checkout-image');
    const thumbs = document.getElementById('checkout-thumbs');
    const qtyInput = document.getElementById('checkout-qty');
    const unitEl = document.getElementById('checkout-unit');
    const qtyLabel = document.getElementById('checkout-quantity-label');
    const totalEl = document.getElementById('checkout-total');
    const title = document.getElementById('checkout-title');
    if (!modal || !form) return;
    const money = (value) => 'US$' + Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const updateTotal = () => {
        const qty = Math.max(1, Math.min(5000, Math.round(Number(qtyInput?.value || 1))));
        const unit = Math.max(0, Number(priceInput?.value || 0));
        if (qtyInput) qtyInput.value = String(qty);
        if (unitEl) unitEl.textContent = money(unit);
        if (qtyLabel) qtyLabel.textContent = String(qty);
        if (totalEl) totalEl.textContent = money(unit * qty);
    };
    const openCheckout = (trigger) => {
        const name = trigger?.dataset?.product || 'Gold Box Set';
        const price = Number(trigger?.dataset?.price || 34);
        const src = trigger?.dataset?.image || 'images/tournament/tournament-gold-box.jpg';
        const hostedButtonProduct = [
            'Best Seller Set', 'Gold Box Set', 'Hard Case Set', 'Black Box Set', 'Large-logo Carbon Box Set',
            'Beginner Fiberglass Paddle - Black', 'Beginner Fiberglass Paddle - Blue',
            'Beginner Fiberglass Paddle - Green', 'Beginner Fiberglass Paddle - Orange',
            'Beginner Fiberglass Paddle - Red', 'Advanced Carbon Paddle - Black White',
            'Advanced Carbon Paddle - Black Green', 'Advanced Carbon Paddle - Black Gradient',
            'Advanced Carbon Paddle - Red Gradient', 'Advanced Carbon Paddle - Brown Black',
            'Advanced Carbon Paddle - Red Black', 'Professional Large-logo Paddle',
            'Professional Foam Paddle', 'Basic Ball Bag', 'Single Paddle Cover',
            'Black Pickleball Sling Bag', 'Cream Pickleball Sling Bag',
            'Logo Injection Ball', 'Logo Rotomolded Ball',
            'Green Steel Frame Net', 'Black Mobile Net'
        ].includes(name);
        if (productName) productName.textContent = name;
        if (productInput) productInput.value = name;
        if (priceInput) priceInput.value = String(price);
        if (image) { image.src = src; image.alt = name; }
        if (title) title.textContent = 'CHECK OUT';
        if (submit) submit.innerHTML = 'CHECK OUT <i class="fas fa-arrow-right"></i>';
        if (qtyInput) {
            qtyInput.max = hostedButtonProduct ? '1' : '5000';
            qtyInput.readOnly = hostedButtonProduct;
            qtyInput.value = '1';
        }
        if (status) status.textContent = hostedButtonProduct
            ? 'One item per payment with this PayPal button. PayPal shows the final amount before you confirm.'
            : 'We will confirm stock, shipping, and payment instructions by email.';
        if (thumbs) thumbs.innerHTML = '';
        modal.hidden = false;
        document.body.style.overflow = 'hidden';
        updateTotal();
    };
    const closeCheckout = () => { modal.hidden = true; document.body.style.overflow = ''; };
    document.querySelectorAll('[data-open-checkout], [data-gallery-checkout]').forEach((trigger) => trigger.addEventListener('click', (event) => { event.preventDefault(); openCheckout(trigger); }));
    document.querySelectorAll('[data-close-checkout]').forEach((trigger) => trigger.addEventListener('click', closeCheckout));
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !modal.hidden) closeCheckout(); });
    qtyInput?.addEventListener('input', updateTotal); qtyInput?.addEventListener('change', updateTotal);
    form.addEventListener('submit', async (event) => {
        event.preventDefault(); if (!form.reportValidity()) return;
        submit.disabled = true; if (status) status.textContent = 'Creating your order...';
        try {
            const response = await fetch('/api/shop/checkout/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.error || 'Order could not be created.');
            window.location.href = result.checkout?.url || '/payment.html?order=' + encodeURIComponent(result.orderId);
        } catch (error) { submit.disabled = false; if (status) status.textContent = error.message || 'Order could not be created.'; }
    });
    const params = new URLSearchParams(window.location.search);
    const requestedProduct = params.get('buy');
    const selectedProduct = Object.hasOwn(window.ACE_CHECKOUT_CATALOG || {}, requestedProduct) ? window.ACE_CHECKOUT_CATALOG[requestedProduct] : null;
    if (selectedProduct) openCheckout({ dataset: { product: requestedProduct, price: String(selectedProduct.price), image: selectedProduct.image } });
});

// --- 2. Animated background canvas ---
const canvas = document.getElementById('bg-canvas');
const ctx = canvas.getContext('2d');

let width, height;
let particles = [];

function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    if (canvas) {
        canvas.width = width;
        canvas.height = height;
    }
}

class Particle {
    constructor() {
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.size = Math.random() * 2;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.opacity = Math.random() * 0.5;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.x > width) this.x = 0;
        if (this.x < 0) this.x = width;
        if (this.y > height) this.y = 0;
        if (this.y < 0) this.y = height;
    }

    draw() {
        ctx.fillStyle = `rgba(204, 255, 0, ${this.opacity})`;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function initParticles() {
    particles = [];
    const count = Math.floor((width * height) / 15000);
    for (let i = 0; i < count; i++) {
        particles.push(new Particle());
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
        particles[i].update();
        particles[i].draw();

        for (let j = i; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < 150) {
                ctx.beginPath();
                ctx.strokeStyle = `rgba(255, 255, 255, ${0.05 - distance / 3000})`;
                ctx.lineWidth = 1;
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.stroke();
            }
        }
    }
    requestAnimationFrame(animateParticles);
}

if (canvas) {
    window.addEventListener('resize', () => {
        resize();
        initParticles();
    });
    resize();
    initParticles();
    animateParticles();
}

// --- 3. Hero Section 3D 鍥剧墖瑙嗚璺熼殢 ---
const heroDisplay = document.querySelector('.paddle-display');
const heroSection = document.querySelector('.hero');

if (heroSection && heroDisplay) {
    heroSection.addEventListener('mousemove', (e) => {
        if (window.innerWidth < 768) return;
        const xAxis = (window.innerWidth / 2 - e.clientX) / 120;
        const yAxis = (window.innerHeight / 2 - e.clientY) / 120;
        heroDisplay.style.transform = `rotateY(${xAxis}deg) rotateX(${yAxis}deg)`;
    });

    heroSection.addEventListener('mouseleave', () => {
        heroDisplay.style.transform = `rotateY(0deg) rotateX(0deg)`;
        heroDisplay.style.transition = 'transform 0.5s ease';
    });

    heroSection.addEventListener('mouseenter', () => {
        heroDisplay.style.transition = 'none';
    });
}

// --- 3.1 棣栧睆绔炴妧绾т骇鍝佽疆鎾?---
const heroCarousel = document.querySelector('[data-hero-carousel]');
const heroImage = heroCarousel?.querySelector('.paddle-img');
const heroLabel = heroCarousel?.querySelector('.hero-slide-label');
const heroDots = heroCarousel ? Array.from(heroCarousel.querySelectorAll('.hero-carousel-dots button')) : [];
const heroSlides = [
    {
        src: 'images/tournament/tournament-gold-box.jpg',
        alt: 'ACE PICK Gold Box Set',
        name: 'Gold Box Set',
        fit: 'contained',
        price: 34,
        checkoutImage: 'images/tournament/tournament-gold-box.jpg'
    },
    {
        src: 'images/tournament/tournament-hardcase.jpg',
        alt: 'ACE PICK Hard Case Set',
        name: 'Hard Case Set',
        fit: 'contained',
        price: 225,
        checkoutImage: 'images/tournament/tournament-hardcase.jpg'
    },
    {
        src: 'images/catalog-groups/apex-03-open-box-main.jpg',
        alt: 'ACE PICK Black Box Set',
        name: 'Black Box Set',
        fit: 'contained',
        price: 102,
        checkoutImage: 'images/catalog-groups/apex-03-open-box-main.jpg'
    },
    {
        src: 'images/tournament/tournament-gen4-foam.jpg',
        alt: 'ACE PICK Professional Foam Paddle',
        name: 'Professional Foam Paddle',
        fit: 'paddle',
        price: 84,
        checkoutImage: 'images/tournament/tournament-gen4-foam.jpg'
    }
];

if (heroCarousel && heroImage && heroSlides.length > 1) {
    let currentHeroSlide = 0;
    let heroSlideTimer;
    let heroPaused = false;

    const setHeroSlide = (nextIndex) => {
        currentHeroSlide = (nextIndex + heroSlides.length) % heroSlides.length;
        const nextSlide = heroSlides[currentHeroSlide];

        heroImage.classList.add('is-changing');
        window.setTimeout(() => {
            heroImage.src = nextSlide.src;
            heroImage.alt = nextSlide.alt;
            if (heroLabel) heroLabel.textContent = nextSlide.name;
            heroImage.classList.toggle('hero-fit-contained', nextSlide.fit === 'contained');
            heroImage.classList.toggle('hero-fit-paddle', nextSlide.fit === 'paddle');
            heroImage.classList.remove('is-changing');
        }, 260);

        heroDots.forEach((dot, index) => {
            dot.classList.toggle('is-active', index === currentHeroSlide);
        });
    };

    const startHeroCarousel = () => {
        window.clearInterval(heroSlideTimer);
        if (heroPaused) return;
        heroSlideTimer = window.setInterval(() => {
            setHeroSlide(currentHeroSlide + 1);
        }, 3500);
    };

    const pauseHeroCarousel = () => {
        heroPaused = true;
        window.clearInterval(heroSlideTimer);
    };

    const goToHeroCheckout = () => {
        const slide = heroSlides[currentHeroSlide];
        const params = new URLSearchParams({
            buy: slide.name,
            price: String(slide.price),
            image: slide.checkoutImage
        });
        window.location.href = `shop.html?${params.toString()}`;
    };

    heroCarousel.addEventListener('mouseenter', pauseHeroCarousel);
    heroCarousel.addEventListener('mouseleave', () => {
        heroPaused = false;
        startHeroCarousel();
    });
    heroCarousel.addEventListener('focusin', pauseHeroCarousel);
    heroCarousel.addEventListener('focusout', (event) => {
        if (!heroCarousel.contains(event.relatedTarget)) {
            heroPaused = false;
            startHeroCarousel();
        }
    });

    heroDots.forEach((dot, index) => {
        dot.addEventListener('mouseenter', () => {
            setHeroSlide(index);
        });
        dot.addEventListener('click', () => {
            setHeroSlide(index);
        });
    });

    heroImage.tabIndex = 0;
    heroImage.setAttribute('role', 'link');
    heroImage.setAttribute('aria-label', 'Open this product checkout');
    heroImage.addEventListener('click', goToHeroCheckout);
    heroImage.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            goToHeroCheckout();
        }
    });

    startHeroCarousel();
}

// --- 4. GSAP entrance animation ---
document.addEventListener("DOMContentLoaded", (event) => {
    if (typeof gsap !== 'undefined') {
        gsap.from(".navbar", { y: -100, opacity: 0, duration: 1, ease: "power3.out" });

        const heroTl = gsap.timeline();
        heroTl.from(".sub-headline", { y: 30, opacity: 0, duration: 0.8, ease: "power2.out" }, "-=0.2")
            .from(".main-headline", { y: 50, opacity: 0, duration: 1, ease: "power3.out" }, "-=0.6")
            .from(".hero-desc", { y: 30, opacity: 0, duration: 0.8 }, "-=0.6")
            .from(".hero-btns .btn", { y: 20, opacity: 0, duration: 0.5, stagger: 0.2, clearProps: "opacity,transform" }, "-=0.4")
            .from(".paddle-display", { x: 100, opacity: 0, rotation: 15, duration: 1.5, ease: "elastic.out(1, 0.7)" }, "-=1");

        const productCards = document.querySelectorAll('.product-card');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    gsap.fromTo(entry.target,
                        { y: 100, opacity: 0 },
                        { y: 0, opacity: 1, duration: 0.8, ease: "power2.out", clearProps: "opacity,transform" }
                    );
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });

        productCards.forEach(card => {
            observer.observe(card);
        });
    }
});
// --- 5. PDF.js logo rendering ---
document.addEventListener('DOMContentLoaded', () => {
    if (typeof pdfjsLib === 'undefined' || typeof pdfBase64 === 'undefined') return;

    const logoCanvas = document.getElementById('pdf-logo-canvas');
    if (!logoCanvas) return;
    const fallbackText = document.getElementById('fallback-logo-text');
    const logoCtx = logoCanvas.getContext('2d');

    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        // Decode the embedded Base64 PDF logo for pdf.js.
    const pdfData = atob(pdfBase64);
    const pdfArray = new Uint8Array(pdfData.length);
    for (let i = 0; i < pdfData.length; i++) {
        pdfArray[i] = pdfData.charCodeAt(i);
    }

    pdfjsLib.getDocument({ data: pdfArray }).promise.then(pdf => {
        return pdf.getPage(1);
    }).then(page => {
        const scale = 3.0;
        const viewport = page.getViewport({ scale: scale });

        logoCanvas.height = viewport.height;
        logoCanvas.width = viewport.width;

        const renderContext = {
            canvasContext: logoCtx,
            viewport: viewport
        };

        return page.render(renderContext).promise;
    }).then(() => {
        logoCanvas.style.display = 'block';
        if (fallbackText) fallbackText.style.display = 'none';
        logoCanvas.style.height = '40px';
        logoCanvas.style.width = 'auto';
    }).catch(err => {
        console.warn('PDF Logo render failed, fallback to text logo:', err);
    });
});

// --- 6. Catalog gallery and shop checkout interactions ---
document.addEventListener('DOMContentLoaded', () => {
    const galleryCheckoutButtons = Array.from(document.querySelectorAll('[data-gallery-checkout]'));

    document.querySelectorAll('[data-scroll-target]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
            const target = document.querySelector(trigger.dataset.scrollTarget);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    const catalogItems = Array.from(document.querySelectorAll('#catalog .catalog-item'));
    const catalogEmpty = document.querySelector('.catalog-empty');
    const catalogGrid = document.querySelector('#catalog .catalog-grid');
    const catalogPrev = document.querySelector('[data-catalog-prev]');
    const catalogNext = document.querySelector('[data-catalog-next]');
    const catalogPageSize = 4;
    const catalogPages = new Map();
    let activeCatalogFilter = 'sets';

    function getCatalogItems(filter) {
        return catalogItems.filter((catalogItem) => filter === 'all' || catalogItem.dataset.category === filter);
    }

    function renderCatalog(filter = 'sets', direction = 'none') {
        activeCatalogFilter = filter;
        const matchingItems = getCatalogItems(filter);
        const pageCount = Math.max(1, Math.ceil(matchingItems.length / catalogPageSize));
        const currentPage = Math.min(catalogPages.get(filter) || 0, pageCount - 1);
        const pageStart = currentPage * catalogPageSize;
        catalogPages.set(filter, currentPage);

        catalogItems.forEach((catalogItem) => {
            const itemIndex = matchingItems.indexOf(catalogItem);
            const isVisible = filter === 'all'
                ? true
                : itemIndex >= pageStart && itemIndex < pageStart + catalogPageSize;
            catalogItem.classList.toggle('is-hidden', !isVisible);
        });

        if (catalogEmpty) {
            catalogEmpty.hidden = matchingItems.length > 0;
        }

        const hasPages = filter !== 'all' && pageCount > 1;
        if (catalogPrev) {
            catalogPrev.hidden = !hasPages;
            catalogPrev.disabled = currentPage === 0;
        }
        if (catalogNext) {
            catalogNext.hidden = !hasPages;
            catalogNext.disabled = currentPage >= pageCount - 1;
        }

        if (catalogGrid && direction !== 'none') {
            catalogGrid.classList.remove('catalog-slide-next', 'catalog-slide-prev');
            void catalogGrid.offsetWidth;
            catalogGrid.classList.add(direction === 'next' ? 'catalog-slide-next' : 'catalog-slide-prev');
        }
    }

    function moveCatalogPage(step) {
        const matchingItems = getCatalogItems(activeCatalogFilter);
        const pageCount = Math.max(1, Math.ceil(matchingItems.length / catalogPageSize));
        const currentPage = catalogPages.get(activeCatalogFilter) || 0;
        const nextPage = Math.max(0, Math.min(pageCount - 1, currentPage + step));
        if (nextPage === currentPage) return;
        catalogPages.set(activeCatalogFilter, nextPage);
        renderCatalog(activeCatalogFilter, step > 0 ? 'next' : 'prev');
    }

    document.querySelectorAll('.catalog-nav li').forEach((item) => {
        item.addEventListener('click', () => {
            const filter = item.dataset.filter || 'all';

            document.querySelectorAll('.catalog-nav li').forEach((li) => li.classList.remove('active'));
            item.classList.add('active');
            catalogPages.set(filter, 0);
            renderCatalog(filter, 'next');
        });
    });

    catalogPrev?.addEventListener('click', () => moveCatalogPage(-1));
    catalogNext?.addEventListener('click', () => moveCatalogPage(1));
    document.querySelector('.catalog-nav li[data-filter="sets"]')?.classList.add('active');
    renderCatalog('sets');

    const galleryData = {
        bestSellerSet: {
            title: 'Sets',
            kicker: 'Best seller',
            desc: 'Two paddles, bag, and balls for players, families and club weekends.',
            product: 'Best Seller Set',
            landedKey: 'bestSellerSet',
            price: 'US$72 / set',
            images: [
                'images/catalog-groups/set-bestseller-paddle-bag-balls-gift-normalized.png'
            ]
        },
        apexGold: {
            title: 'Sets',
            kicker: 'Sets',
            desc: 'Gold box set view.',
            product: 'Gold Box Set',
            landedKey: 'goldBoxSet',
            price: 'US$34 / set',
            images: [
                'images/catalog-groups/apex-01.jpg'
            ]
        },
        apexCase: {
            title: 'Sets',
            kicker: 'Sets',
            desc: 'Hard case set views.',
            product: 'Hard Case Set',
            landedKey: 'hardCaseSet',
            price: 'US$225 / set',
            images: [
                'images/catalog-groups/apex-02.jpg'
            ]
        },
        apexBlack: {
            title: 'Sets',
            kicker: 'Sets',
            desc: 'Black box set views.',
            product: 'Black Box Set',
            landedKey: 'blackBoxSet',
            price: 'US$102 / set',
            images: [
                'images/catalog-groups/apex-03-open-box-main.jpg',
                'images/catalog-groups/apex-03-cover.jpg',
            ]
        },
        largeLogoBoxSet: {
            title: 'Sets',
            kicker: 'Professional set',
            desc: 'Large-logo carbon paddle gift box set.',
            product: 'Large-logo Carbon Box Set',
            landedKey: 'hardCaseSet',
            price: 'US$225 / set',
            images: [
                'images/catalog-groups/set-large-logo-carbon-box.jpg'
            ]
        },
        largeLogoPro: {
            title: 'Professional',
            kicker: 'Large-logo carbon paddle',
            desc: 'Professional paddle with large ACE PICK branding.',
            product: 'Professional Large-logo Paddle',
            landedKey: 'professionalPaddle',
            price: 'US$84 / pc',
            images: [
                'images/catalog-groups/normalized/professional-large-logo-paddle-centered-v3.png'
            ]
        },
        apexFoam: {
            title: 'Professional',
            kicker: 'Professional tier',
            desc: 'Professional foam paddle view.',
            product: 'Professional Foam Paddle',
            landedKey: 'professionalPaddle',
            price: 'US$84 / pc',
            images: [
                'images/catalog-groups/apex-04.jpg'
            ]
        },
        ascentFlat02: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Black White',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-flat-02-01-centered.png',
                'images/catalog-groups/ascent-flat-02-02.jpg',
                'images/catalog-groups/ascent-flat-02-03.jpg',
                'images/catalog-groups/ascent-flat-02-04.jpg'
            ]
        },
        ascentFlat03: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Black Green',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-flat-03-01-centered.png',
                'images/catalog-groups/ascent-flat-03-02.jpg',
                'images/catalog-groups/ascent-flat-03-03.jpg',
                'images/catalog-groups/ascent-flat-03-04.jpg'
            ]
        },
        ascentFlat04: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Black Gradient',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-flat-04-01-centered.png',
                'images/catalog-groups/ascent-flat-04-02.jpg',
                'images/catalog-groups/ascent-flat-04-03.jpg',
                'images/catalog-groups/ascent-flat-04-04.jpg'
            ]
        },
        ascentFlat05: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Red Gradient',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-flat-05-01-centered.png',
                'images/catalog-groups/ascent-flat-05-02.jpg',
                'images/catalog-groups/ascent-flat-05-03.jpg',
                'images/catalog-groups/ascent-flat-05-04.jpg'
            ]
        },
        ascentRound06: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Brown Black',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-round-06-01-centered.png',
                'images/catalog-groups/ascent-round-06-02.jpg',
                'images/catalog-groups/ascent-round-06-03.jpg',
                'images/catalog-groups/ascent-round-06-04.jpg'
            ]
        },
        ascentRound07: {
            title: 'Advanced',
            kicker: 'Advanced tier',
            desc: 'Cold-press carbon paddle views for players who want more control and pop.',
            product: 'Advanced Carbon Paddle - Red Black',
            landedKey: 'advancedPaddle',
            price: 'US$31 / pc',
            images: [
                'images/catalog-groups/normalized/ascent-round-07-02-centered.png',
                'images/catalog-groups/ascent-round-07-03.jpg',
                'images/catalog-groups/ascent-round-07-04.jpg',
                'images/catalog-groups/ascent-round-07-01.jpg'
            ]
        },
        foundation01: {
            title: 'Beginner',
            kicker: 'Beginner tier',
            desc: 'Fiberglass paddle view.',
            product: 'Beginner Fiberglass Paddle - Black',
            landedKey: 'beginnerPaddle',
            price: 'US$15 / pc',
            images: [
                'images/catalog-groups/normalized/foundation-02-centered.png'
            ]
        },
        foundation02: {
            title: 'Beginner',
            kicker: 'Beginner tier',
            desc: 'Fiberglass paddle view.',
            product: 'Beginner Fiberglass Paddle - Green',
            landedKey: 'beginnerPaddle',
            price: 'US$15 / pc',
            images: [
                'images/catalog-groups/normalized/foundation-03-centered.png'
            ]
        },
        foundation03: {
            title: 'Beginner',
            kicker: 'Beginner tier',
            desc: 'Fiberglass paddle view.',
            product: 'Beginner Fiberglass Paddle - Blue',
            landedKey: 'beginnerPaddle',
            price: 'US$15 / pc',
            images: [
                'images/catalog-groups/normalized/foundation-04-centered.png'
            ]
        },
        foundation04: {
            title: 'Beginner',
            kicker: 'Beginner tier',
            desc: 'Fiberglass paddle view.',
            product: 'Beginner Fiberglass Paddle - Red',
            landedKey: 'beginnerPaddle',
            price: 'US$15 / pc',
            images: [
                'images/catalog-groups/normalized/foundation-05-centered.png'
            ]
        },
        foundation05: {
            title: 'Beginner',
            kicker: 'Beginner tier',
            desc: 'Fiberglass paddle view.',
            product: 'Beginner Fiberglass Paddle - Orange',
            landedKey: 'beginnerPaddle',
            price: 'US$15 / pc',
            images: [
                'images/catalog-groups/normalized/foundation-06-centered.png'
            ]
        },
        basicBallBag: {
            title: 'Bag',
            kicker: 'Accessories',
            desc: 'Basic pickleball bag for balls and everyday court carry. Bag only, paddle not included.',
            product: 'Basic Ball Bag',
            landedKey: 'basicBallBag',
            price: 'US$6 / pc',
            specs: ['Everyday carry', 'Unit: pc', 'Bag only'],
            images: [
                'images/catalog-groups/bag-basic-ball-gray.jpg'
            ]
        },
        singlePaddleCover: {
            title: 'Bag',
            kicker: 'Single paddle cover',
            desc: 'Single paddle cover for cleaner storage and travel. Cover only, paddle not included.',
            product: 'Single Paddle Cover',
            landedKey: 'singlePaddleCover',
            price: 'US$6 / pc',
            specs: ['Paddle protection', 'Unit: pc', 'Cover only'],
            images: [
                'images/catalog-groups/bag-single-paddle-cover-front.jpg',
                'images/catalog-groups/bag-single-paddle-cover-angle.jpg'
            ]
        },
        pickleballSlingBagBlack: {
            title: 'Bag',
            kicker: 'Pickleball bag',
            desc: 'Black pickleball sling bag for daily court carry. Bag only, paddle not included.',
            product: 'Black Pickleball Sling Bag',
            landedKey: 'pickleballSlingBag',
            price: 'US$16.90 / pc',
            specs: ['Color: black', 'Unit: pc', 'Bag only'],
            images: [
                'images/catalog-groups/bag-sling-black-official.jpg'
            ]
        },
        pickleballSlingBagCream: {
            title: 'Bag',
            kicker: 'Pickleball bag',
            desc: 'Cream pickleball sling bag for daily court carry. Bag only, paddle not included.',
            product: 'Cream Pickleball Sling Bag',
            landedKey: 'pickleballSlingBag',
            price: 'US$16.90 / pc',
            specs: ['Color: cream', 'Unit: pc', 'Bag only'],
            images: [
                'images/catalog-groups/normalized/bag-sling-cream-centered.png'
            ]
        },
        injectionBallsLogo: {
            title: 'Balls',
            kicker: 'Injection molded',
            desc: 'Injection molded pickleball for training, family games and club practice.',
            product: 'Logo Injection Ball',
            landedKey: 'injectionBallsLogo',
            price: 'US$1 / pc',
            specs: ['Process: injection molded', 'Logo or plain color option', 'Unit: pc'],
            images: [
                'images/catalog-groups/balls-injection-logo-pack.jpg',
                'images/catalog-groups/balls-plain-injection-colors.png',
                'images/catalog-groups/balls-injection-color-tubes.jpg'
            ]
        },
        rotomoldedBallsLogo: {
            title: 'Balls',
            kicker: 'Rotomolded',
            desc: 'One-piece rotomolded pickleball with ACE PICK logo for consistent practice play.',
            product: 'Logo Rotomolded Ball',
            landedKey: 'rotomoldedBallsLogo',
            price: 'US$2 / pc',
            specs: ['Process: one-piece rotomolded', 'Logo: ACE PICK logo', 'Unit: pc'],
            images: [
                'images/catalog-groups/balls-rotomolded-logo-pair.jpg',
                'images/catalog-groups/balls-rotomolded-logo-single.jpg',
                'images/catalog-groups/balls-rotomolded-color-live.jpg'
            ]
        },
        netGreenSteel: {
            title: 'Net',
            kicker: 'Court equipment',
            desc: 'Green steel frame net view.',
            product: 'Green Steel Frame Net',
            landedKey: 'steelNet',
            price: 'US$1,020 / set',
            images: [
                'images/catalog-groups/net-green-steel.jpg'
            ]
        },
        netBlackMobile: {
            title: 'Net',
            kicker: 'Court equipment',
            desc: 'Black mobile net view.',
            product: 'Black Mobile Net',
            landedKey: 'mobileNet',
            price: 'US$134 / set',
            images: [
                'images/catalog-groups/net-black-mobile.jpg'
            ]
        }
    };

    const searchModal = document.getElementById('site-search-modal');
    const searchInput = document.getElementById('site-search-input');
    const recommendationsEl = document.getElementById('search-recommendations');
    const historyEl = document.getElementById('search-history');
    const resultsEl = document.getElementById('search-results');
    const navIcons = document.querySelector('.nav-icons');
    const recommendedKeys = ['bestSellerSet', 'apexGold', 'largeLogoPro', 'foundation02'];
    const searchableProducts = Object.entries(galleryData).map(([key, product]) => ({
        key,
        name: product.product,
        category: product.title,
        kicker: product.kicker,
        description: product.desc,
        image: product.images[0],
        price: product.price
    }));

    function searchCard(product) {
        return `<button class="search-product" type="button" data-search-result="${product.key}">
            <img src="${product.image}" alt="">
            <span><small>${product.category}</small><strong>${product.name}</strong><em>${product.price}</em></span>
            <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
        </button>`;
    }

    function escapeSearchText(value) {
        return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    }

    function renderSearchHistory() {
        if (!historyEl || !window.AcePickStore) return;
        const history = window.AcePickStore.getSearchHistory();
        historyEl.innerHTML = history.length ? `<h3>Recent searches</h3><div class="search-history-list">${history.map((term) => {
            const safeTerm = escapeSearchText(term);
            return `<button class="search-history-term" type="button" data-history-term="${safeTerm}"><i class="fas fa-clock-rotate-left"></i><span>${safeTerm}</span><b data-remove-history="${safeTerm}" aria-label="Remove ${safeTerm}"><i class="fas fa-xmark"></i></b></button>`;
        }).join('')}</div>` : '';
    }

    function renderSearch(query = '') {
        const term = query.trim().toLowerCase();
        if (!term) {
            const recommended = recommendedKeys.map((key) => searchableProducts.find((product) => product.key === key)).filter(Boolean);
            recommendationsEl.innerHTML = `<h3>Suggested for you</h3><div class="search-products-grid">${recommended.map(searchCard).join('')}</div>`;
            resultsEl.innerHTML = '';
            renderSearchHistory();
            return;
        }
        const matches = searchableProducts.filter((product) => [product.name, product.category, product.kicker, product.description]
            .join(' ').toLowerCase().includes(term));
        recommendationsEl.innerHTML = '';
        historyEl.innerHTML = '';
        resultsEl.innerHTML = matches.length
            ? `<h3>${matches.length} product${matches.length === 1 ? '' : 's'} found</h3><div class="search-results-list">${matches.map(searchCard).join('')}</div>`
            : '<div class="search-empty"><i class="fas fa-magnifying-glass"></i><strong>No products found</strong><span>Try a product name, series, or category.</span></div>';
    }

    function closeSearch() {
        if (!searchModal) return;
        searchModal.hidden = true;
        navIcons?.classList.remove('is-searching');
        document.body.style.overflow = '';
    }

    function openSearch() {
        if (!searchModal || !searchInput) return;
        searchModal.hidden = false;
        navIcons?.classList.add('is-searching');
        document.body.style.overflow = 'hidden';
        searchInput.value = '';
        renderSearch();
        window.setTimeout(() => searchInput.focus(), 80);
    }

    document.querySelectorAll('[data-open-search]').forEach((button) => button.addEventListener('click', openSearch));
    document.querySelectorAll('[data-close-search]').forEach((button) => button.addEventListener('click', closeSearch));
    searchInput?.addEventListener('input', () => renderSearch(searchInput.value));
    searchInput?.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (searchInput.value.trim()) {
            window.AcePickStore?.saveSearch(searchInput.value);
            renderSearch(searchInput.value);
        }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && searchModal && !searchModal.hidden) closeSearch();
    });
    [recommendationsEl, resultsEl, historyEl].forEach((container) => container?.addEventListener('click', (event) => {
        const remove = event.target.closest('[data-remove-history]');
        if (remove) {
            event.preventDefault();
            event.stopPropagation();
            window.AcePickStore?.removeSearchHistory(remove.dataset.removeHistory);
            renderSearch(searchInput?.value || '');
            return;
        }
        const history = event.target.closest('[data-history-term]');
        if (history && searchInput) {
            searchInput.value = history.dataset.historyTerm;
            window.AcePickStore?.saveSearch(searchInput.value);
            renderSearch(searchInput.value);
            return;
        }
        const result = event.target.closest('[data-search-result]');
        if (!result) return;
        const product = searchableProducts.find((entry) => entry.key === result.dataset.searchResult);
        if (!product) return;
        window.AcePickStore?.saveSearch(product.name);
        closeSearch();
        openGallery(product.key);
    }));
    if (new URLSearchParams(window.location.search).get('search') === '1') {
        window.setTimeout(openSearch, 80);
        window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.hash}`);
    }

    const galleryModal = document.getElementById('product-gallery-modal');
    const galleryTitle = document.getElementById('gallery-title');
    const galleryKicker = document.getElementById('gallery-kicker');
    const galleryDesc = document.getElementById('gallery-desc');
    const galleryPrice = document.getElementById('gallery-price');
    const gallerySpecs = document.getElementById('gallery-specs');
    const galleryMainImg = document.getElementById('gallery-main-img');
    const galleryThumbs = document.getElementById('gallery-thumbs');
    const galleryCheckout = document.querySelector('[data-gallery-checkout]');
    let currentGalleryProduct = '';
    let currentGalleryKey = '';

    function openGallery(group) {
        const data = galleryData[group];
        if (!data || !galleryModal || !galleryMainImg || !galleryThumbs) return;

        currentGalleryProduct = data.product;
        currentGalleryKey = group;
        galleryTitle.textContent = data.title;
        galleryKicker.textContent = data.kicker;
        galleryDesc.textContent = data.desc;
        if (galleryPrice) {
            galleryPrice.textContent = data.price || '';
            galleryPrice.hidden = !data.price;
        }
        galleryCheckoutButtons.forEach((button) => {
            button.dataset.product = data.product || 'Gold Box Set';
            button.dataset.price = String(data.price || '34').replace(/[^\d.]/g, '') || '34';
            button.dataset.image = data.images[0] || 'images/tournament/tournament-gold-box.jpg';
        });
        if (gallerySpecs) {
            gallerySpecs.innerHTML = '';
            (data.specs || []).forEach((spec) => {
                const item = document.createElement('li');
                item.textContent = spec;
                gallerySpecs.appendChild(item);
            });
            gallerySpecs.hidden = !(data.specs || []).length;
        }
        galleryMainImg.src = data.images[0];
        galleryMainImg.alt = `${data.title} detail view`;

        galleryThumbs.innerHTML = '';
        data.images.forEach((src, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = index === 0 ? 'is-active' : '';
            button.setAttribute('aria-label', `View ${data.title} image ${index + 1}`);

            const img = document.createElement('img');
            img.src = src;
            img.alt = `${data.title} thumbnail ${index + 1}`;
            button.appendChild(img);

            button.addEventListener('click', () => {
                galleryMainImg.src = src;
                galleryMainImg.alt = `${data.title} detail view ${index + 1}`;
                galleryThumbs.querySelectorAll('button').forEach((thumb) => thumb.classList.remove('is-active'));
                button.classList.add('is-active');
            });

            galleryThumbs.appendChild(button);
        });

        galleryModal.hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeGallery() {
        if (!galleryModal) return;
        galleryModal.hidden = true;
        document.body.style.overflow = '';
    }

    document.querySelectorAll('[data-open-gallery]').forEach((trigger) => {
        trigger.addEventListener('click', () => openGallery(trigger.dataset.openGallery));
    });

    document.querySelectorAll('[data-close-gallery]').forEach((trigger) => {
        trigger.addEventListener('click', closeGallery);
    });

    if (galleryCheckout) {
        galleryCheckout.addEventListener('click', () => {
            closeGallery();
            const current = galleryData[currentGalleryKey];
            if (current) document.dispatchEvent(new CustomEvent('acepick:open-cart-modal', {
                detail: { product: current.product, price: String(current.price).replace(/[^\d.]/g, ''), image: current.images[0], images: current.images }
            }));
        });
    }

    galleryCheckoutButtons.forEach((trigger) => {
        trigger.addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('acepick:open-cart-modal', {
                detail: {
                    product: trigger.dataset.product || 'Gold Box Set',
                    price: trigger.dataset.price || '34',
                    image: trigger.dataset.image || 'images/tournament/tournament-gold-box.jpg'
                }
            }));
        });
    });
});
