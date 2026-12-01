@extends('layouts.site')

@section('title', '404 — Matt Rademacher')

@section('content')
<section class="error-page">
    <div class="wrap">
        <p class="kicker">
            <span class="kicker-dot" aria-hidden="true"></span>
            Error 404
        </p>
        <h1>Page not found.</h1>
        <p class="lede">Nothing at this address. Head back to the start.</p>
        <a class="btn-primary btn-back" href="/">
            <svg class="icon" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M13.5 8h-11m0 0L7 3.5M2.5 8 7 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>Back to home</span>
        </a>
    </div>
</section>
@endsection
