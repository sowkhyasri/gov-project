/**
 * SchemeSaathi - Global App JavaScript
 * Shared utilities, auth helpers, and navigation logic
 */

const API_BASE = '/api';

// ============ AUTH HELPERS ============
function getToken() { return localStorage.getItem('schemeToken'); }
function getUser() { return JSON.parse(localStorage.getItem('schemeUser') || '{}'); }

function logout() {
    localStorage.removeItem('schemeToken');
    localStorage.removeItem('schemeUser');
    localStorage.removeItem('schemeResults');
    localStorage.removeItem('schemeProfile');
    window.location.href = 'login.html';
}

// Update nav based on auth state
function updateNavAuth() {
    const token = getToken();
    const user = getUser();
    const loginLink = document.getElementById('loginNavLink');
    const signupLink = document.getElementById('signupNavLink');
    const dashboardLink = document.getElementById('dashboardNavLink');
    const logoutBtn = document.getElementById('logoutBtn');
    const userBadge = document.getElementById('userNameBadge');

    if (token && user.fullName) {
        if (loginLink) loginLink.style.display = 'none';
        if (signupLink) signupLink.style.display = 'none';
        if (dashboardLink) dashboardLink.style.display = 'inline';
        if (logoutBtn) logoutBtn.style.display = 'inline';
        if (userBadge) userBadge.textContent = user.fullName.split(' ')[0];
    } else {
        if (loginLink) loginLink.style.display = 'inline';
        if (signupLink) signupLink.style.display = 'inline';
        if (dashboardLink) dashboardLink.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'none';
    }
}

// ============ ANIMATED HELPERS ============
function animateNumber(el, target, suffix = '') {
    let current = 0;
    const step = target / 60;
    const timer = setInterval(() => {
        current += step;
        if (current >= target) { current = target; clearInterval(timer); }
        el.textContent = Math.floor(current) + suffix;
    }, 16);
}

// ============ HAMBURGER MENU ============
function initHamburger() {
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('navLinks');
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('nav-open');
            hamburger.classList.toggle('active');
        });
    }
}

// ============ NAVBAR SCROLL ============
function initNavbarScroll() {
    const navbar = document.getElementById('navbar');
    if (!navbar) return;
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.style.boxShadow = '0 4px 32px rgba(0,0,0,0.4)';
        } else {
            navbar.style.boxShadow = 'none';
        }
    });
}

// ============ SCHEME API HELPERS ============
async function apiPost(url, body, requiresAuth = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (requiresAuth) headers['Authorization'] = 'Bearer ' + getToken();
    const res = await fetch(API_BASE + url, { method: 'POST', headers, body: JSON.stringify(body) });
    return res.json();
}

async function apiGet(url, requiresAuth = true) {
    const headers = {};
    if (requiresAuth) headers['Authorization'] = 'Bearer ' + getToken();
    const res = await fetch(API_BASE + url, { headers });
    return res.json();
}

// ============ INIT ============
document.addEventListener('DOMContentLoaded', () => {
    updateNavAuth();
    initHamburger();
    initNavbarScroll();
});
