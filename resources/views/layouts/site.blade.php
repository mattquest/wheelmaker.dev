<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex">
    <meta name="description" content="Matt Rademacher — software engineer building AI products and web software end to end.">
    <meta name="theme-color" content="#f8f5ef">
    <title>@yield('title', 'Matt Rademacher — Software Engineer')</title>
    <link rel="icon" href="/favicon.ico">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..600;1,9..144,400..500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/css/site.css">
    @if(config('app.recaptcha_site_key'))
    <meta name="recaptcha-site-key" content="{{ config('app.recaptcha_site_key') }}">
    <script src="https://www.google.com/recaptcha/api.js?render={{ config('app.recaptcha_site_key') }}"></script>
    @endif
</head>
<body>
    <a class="skip-link" href="#main">Skip to content</a>

    <header class="site-header">
        <div class="wrap header-inner">
            <a class="wordmark" href="/">
                <svg class="brand-mark" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.4"/>
                    <circle cx="12" cy="12" r="2.25" fill="currentColor"/>
                    <path d="M12 2.5v5.25M12 16.25v5.25M2.5 12h5.25M16.25 12h5.25M5.28 5.28l3.71 3.71M15.01 15.01l3.71 3.71M18.72 5.28l-3.71 3.71M8.99 15.01l-3.71 3.71" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                </svg>
                <span>Matt Rademacher</span>
            </a>
            <nav class="site-nav" aria-label="Sections">
                <a href="/#now" data-nav="now">Now</a>
                <a href="/#work" data-nav="work">Work</a>
                <a href="/#about" data-nav="about">About</a>
                <a href="/#contact" data-nav="contact">Contact</a>
            </nav>
        </div>
        <div class="scroll-progress" aria-hidden="true"></div>
    </header>

    <main id="main">
        @yield('content')
    </main>

    <footer class="site-footer">
        <div class="wrap footer-inner">
            <div class="footer-brand">
                <svg class="brand-mark brand-mark--muted" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.5"/>
                    <circle cx="12" cy="12" r="2.25" fill="currentColor"/>
                    <path d="M12 2.5v5.25M12 16.25v5.25M2.5 12h5.25M16.25 12h5.25" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
                </svg>
                <p>© {{ date('Y') }} Matt Rademacher · Wheelmaker, LLC</p>
            </div>
            <p class="footer-note">No trackers, no cookies for ads, nothing to accept.</p>
        </div>
    </footer>

    <script src="/js/site.js" defer></script>
</body>
</html>
