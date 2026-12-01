@extends('layouts.site')

@section('content')
<section class="hero">
    <div class="wrap hero-grid">
        <div class="hero-main">
            <p class="kicker">
                <span class="kicker-dot" aria-hidden="true"></span>
                Software Engineer
            </p>
            <h1>I build <em>AI products</em>,<br>end to end.</h1>
            <p class="lede">Software engineer focused on AI product engineering — crafting thoughtful interfaces, resilient APIs, and the infrastructure that keeps them fast.</p>

            <div class="hero-actions">
                <button class="btn-resume" id="resumeBtn" type="button">
                    <span>Download résumé</span>
                    <svg class="icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M8 2.5v7.75m0 0L4.75 7M8 10.25 11.25 7M2.75 13.25h10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </button>
                <a class="btn-ghost" href="#contact">Get in touch</a>
            </div>

            <div class="hero-links" aria-label="External profiles">
                <a class="text-link" href="https://github.com/mattquest" target="_blank" rel="noopener">
                    <span>GitHub</span>
                    <span class="arrow" aria-hidden="true">↗</span>
                </a>
                <span class="link-sep" aria-hidden="true">·</span>
                <a class="text-link" href="https://stackoverflow.com/users/2227763/wheelmaker" target="_blank" rel="noopener">
                    <span>Stack Overflow</span>
                    <span class="arrow" aria-hidden="true">↗</span>
                </a>
            </div>

            @if(session('resume_error'))
                <p class="form-error" role="alert">{{ session('resume_error') }}</p>
            @endif
            <form id="resumeForm" method="post" action="/download-resume" class="visually-hidden" aria-hidden="true" tabindex="-1">
                @csrf
                <input type="hidden" name="token" id="resumeToken">
            </form>
        </div>

        <aside class="hero-folio" aria-label="Overview">
            <div class="folio-header">
                <span class="folio-label">Index</span>
                <span class="folio-domain">wheelmaker.dev</span>
            </div>
            <dl class="folio-list">
                <div class="folio-row">
                    <dt>Focus</dt>
                    <dd>AI Product Engineering</dd>
                </div>
                <div class="folio-row">
                    <dt>Scope</dt>
                    <dd>Interface · API · Infrastructure</dd>
                </div>
                <div class="folio-row">
                    <dt>Ventures</dt>
                    <dd>Miloh · save.ws · ROENWOOD</dd>
                </div>
                <div class="folio-row">
                    <dt>Entity</dt>
                    <dd>Wheelmaker, LLC</dd>
                </div>
            </dl>
        </aside>
    </div>
</section>

<section class="section" id="now" data-reveal>
    <div class="wrap section-grid">
        <div class="section-rail">
            <h2 class="section-head"><span class="section-num">01</span> Now</h2>
            <p class="section-sub">What has my attention at the moment.</p>
        </div>
        <div class="section-body">
            <div class="now-list">
                <article class="now-item">
                    <div class="now-copy">
                        <h3>AI product engineering</h3>
                        <p>Designing and building AI-powered products, and the systems behind them.</p>
                    </div>
                    <span class="tag tag--active">
                        <span class="tag-dot" aria-hidden="true"></span>
                        Current focus
                    </span>
                </article>
                <article class="now-item">
                    <div class="now-copy">
                        <h3>Miloh</h3>
                        <p>A fitness app I'm building — coaching that adapts to the athlete, not the other way around.</p>
                    </div>
                    <span class="tag">In progress</span>
                </article>
                <article class="now-item">
                    <div class="now-copy">
                        <h3>ROENWOOD</h3>
                        <p>General contracting — commercial and residential construction.</p>
                    </div>
                    <span class="tag">Est. 2026</span>
                </article>
            </div>
        </div>
    </div>
</section>

<section class="section" id="work" data-reveal>
    <div class="wrap section-grid">
        <div class="section-rail">
            <h2 class="section-head"><span class="section-num">02</span> Work</h2>
            <p class="section-sub">Selected products, ventures, and open-source code.</p>
        </div>
        <div class="section-body">
            <div class="work-grid">
                <article class="work-card">
                    <div class="work-card-top">
                        <h3>Miloh</h3>
                        <span class="tag">In progress</span>
                    </div>
                    <p>Adaptive fitness coaching. Currently in development.</p>
                    <span class="work-meta">Product · Fitness</span>
                </article>

                <a class="work-card work-card--link" href="https://save.ws" target="_blank" rel="noopener">
                    <div class="work-card-top">
                        <h3>save.ws</h3>
                        <span class="card-arrow" aria-hidden="true">↗</span>
                    </div>
                    <p>Price comparisons for health tests and everyday buys — the short version of hours of research.</p>
                    <span class="work-meta">save.ws</span>
                </a>

                <a class="work-card work-card--link" href="https://www.roenwood.com" target="_blank" rel="noopener">
                    <div class="work-card-top">
                        <h3>ROENWOOD</h3>
                        <span class="card-arrow" aria-hidden="true">↗</span>
                    </div>
                    <p>LeCrockemacher, LLC — general contracting.</p>
                    <span class="work-meta">roenwood.com</span>
                </a>

                <a class="work-card work-card--link" href="https://github.com/mattquest" target="_blank" rel="noopener">
                    <div class="work-card-top">
                        <h3>GitHub</h3>
                        <span class="card-arrow" aria-hidden="true">↗</span>
                    </div>
                    <p>Open-source work and side projects, under mattquest.</p>
                    <span class="work-meta">github.com/mattquest</span>
                </a>
            </div>

            <p class="earlier">
                <span class="earlier-label">Earlier</span>
                <span>Laravue SPA, Liftmas, Coveted Clothing — small businesses and tools from a previous chapter.</span>
            </p>
        </div>
    </div>
</section>

<section class="section" id="about" data-reveal>
    <div class="wrap section-grid">
        <div class="section-rail">
            <h2 class="section-head"><span class="section-num">03</span> About</h2>
            <p class="section-sub">Background &amp; standard of craft.</p>
        </div>
        <div class="section-body about-body">
            <p class="about-lead">Most of my career has been building web products end to end — the interface, the API, the infrastructure, all of it. Today that work is centered on AI product engineering.</p>
            <p>On the side I build products and run ventures with the same standard: well made, plainly stated. This page included.</p>

            <ul class="craft-list" aria-label="Core disciplines">
                <li>Product Interfaces</li>
                <li>AI Systems</li>
                <li>APIs &amp; Architecture</li>
                <li>Infrastructure</li>
            </ul>
        </div>
    </div>
</section>

<section class="section" id="contact" data-reveal>
    <div class="wrap section-grid">
        <div class="section-rail">
            <h2 class="section-head"><span class="section-num">04</span> Contact</h2>
            <p class="section-sub">Want to talk about a project, a role, or a collaboration? Send a note — it goes straight to my inbox.</p>
        </div>
        <div class="section-body">
            <div class="contact-card">
                <form id="contactForm" method="post" action="/contact" novalidate>
                    @csrf
                    <div class="field-row">
                        <div class="field">
                            <label for="cf-name">Name</label>
                            <input id="cf-name" name="name" type="text" autocomplete="name" placeholder="Jane Doe" required maxlength="100" data-error="cf-name-error">
                            <p id="cf-name-error" class="field-error">Please enter your name.</p>
                        </div>
                        <div class="field">
                            <label for="cf-email">Email</label>
                            <input id="cf-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required maxlength="150" data-error="cf-email-error">
                            <p id="cf-email-error" class="field-error">Please enter a valid email address.</p>
                        </div>
                    </div>

                    <div class="field">
                        <label for="cf-company">Company <span class="optional">(optional)</span></label>
                        <input id="cf-company" name="company" type="text" autocomplete="organization" placeholder="Company or team" maxlength="100">
                    </div>

                    <div class="field">
                        <label for="cf-message">Message</label>
                        <textarea id="cf-message" name="message" rows="5" placeholder="What are you working on?" required maxlength="5000" data-error="cf-message-error"></textarea>
                        <p id="cf-message-error" class="field-error">Please enter a message.</p>
                    </div>

                    <div class="field honeypot" aria-hidden="true">
                        <label for="cf-website">Website</label>
                        <input id="cf-website" name="website" type="text" tabindex="-1" autocomplete="off">
                    </div>

                    <input type="hidden" name="token" id="contactToken">

                    <div class="form-footer">
                        <button class="btn-primary" type="submit" id="contactSubmit">
                            <span>Send message</span>
                            <svg class="icon" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M2.5 8h11m0 0L9 3.5M13.5 8 9 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                        </button>
                        <p class="form-status" id="contactStatus" role="status" aria-live="polite"></p>
                    </div>
                </form>
            </div>
        </div>
    </div>
</section>
@endsection
