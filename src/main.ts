/**
 * 고려대학교 교육대학원 제27기 미래교육 최고위과정 (KU-FEMP)
 * Interactive Editorial Monograph Controller
 */

import { FORM_ENDPOINT } from './form-config';

interface ApplicationPass {
  type: 'apply' | 'consult';
  name: string;
  org: string;
  phone: string;
  email: string;
  interest: string;
  note: string;
  reEnroll: boolean;
  passCode: string;
  issuedAt: string;
  submitted: boolean;
}

const SUBMIT_TIMEOUT_MS = 12000;
const STORAGE_KEY = 'ku_femp_27_application_pass_v1';
const ENTRANCE_TARGET_ISO = '2027-03-17T09:30:00+09:00'; // 2027년 3월 셋째 주 수요일 예정

let toastTimer: number | null = null;

function showToast(message: string): void {
  const el = document.getElementById('toastRegion');
  if (!el) return;
  el.textContent = message;
  el.classList.add('visible');
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    el.classList.remove('visible');
  }, 2800);
}

async function copyToClipboard(text: string, successMsg: string): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    showToast(successMsg);
  } catch {
    showToast('복사에 실패했습니다. 직접 선택하여 복사해 주세요.');
  }
}

/* ============================================================================
   1. OPENING LETTERPRESS CURTAIN
   ============================================================================ */
function initOpeningCurtain(): void {
  const curtain = document.getElementById('introCurtain');
  const openBtn = document.getElementById('openCurtainBtn');
  const replayBtn = document.getElementById('replayCurtainBtn');
  if (!curtain) return;

  window.requestAnimationFrame(() => {
    curtain.classList.add('loaded');
  });

  const dismissCurtain = (): void => {
    if (curtain.classList.contains('settled')) return;
    curtain.classList.add('settled');
    document.body.classList.remove('curtain-locked');
  };

  const reopenCurtain = (): void => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    curtain.classList.remove('settled');
    document.body.classList.add('curtain-locked');
  };

  openBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissCurtain();
  });

  curtain.addEventListener('click', () => {
    dismissCurtain();
  });

  curtain.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY > 12) {
        dismissCurtain();
      }
    },
    { passive: true }
  );

  let touchStartY = 0;
  curtain.addEventListener(
    'touchstart',
    (e) => {
      touchStartY = e.touches[0]?.clientY ?? 0;
    },
    { passive: true }
  );

  curtain.addEventListener(
    'touchmove',
    (e) => {
      const currentY = e.touches[0]?.clientY ?? 0;
      if (touchStartY - currentY > 28) {
        dismissCurtain();
      }
    },
    { passive: true }
  );

  window.addEventListener('keydown', (e) => {
    if (!curtain.classList.contains('settled')) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Escape') {
        e.preventDefault();
        dismissCurtain();
      }
    }
  });

  replayBtn?.addEventListener('click', () => {
    reopenCurtain();
  });
}

/* ============================================================================
   2. NAVIGATION, MOBILE DRAWER, READING PROGRESS & SCROLL REVEAL
   ============================================================================ */
function initNavigation(): void {
  const mobileBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileNavDrawer');
  const headerRsvpBtn = document.getElementById('headerRsvpBtn');
  const mobileRsvpBtn = document.getElementById('mobileRsvpBtn');
  const progressBar = document.getElementById('readingProgressBar');
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.header-nav-link'));
  const mobileLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.mobile-nav-link'));

  const closeMobileMenu = (): void => {
    mobileDrawer?.classList.remove('open');
    mobileBtn?.setAttribute('aria-expanded', 'false');
  };

  mobileBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer?.classList.toggle('open') ?? false;
    mobileBtn.setAttribute('aria-expanded', String(isOpen));
  });

  mobileLinks.forEach((link) => {
    link.addEventListener('click', closeMobileMenu);
  });

  const scrollToRsvp = (precheckReEnroll = false): void => {
    closeMobileMenu();
    const target = document.getElementById('chapter-rsvp');
    if (precheckReEnroll) {
      const returningRadio = document.getElementById('inputAdmissionReturning') as HTMLInputElement | null;
      if (returningRadio) returningRadio.checked = true;
    }
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  headerRsvpBtn?.addEventListener('click', () => scrollToRsvp(false));
  mobileRsvpBtn?.addEventListener('click', () => scrollToRsvp(false));

  document.querySelectorAll<HTMLElement>('[data-action="scroll-rsvp"]').forEach((btn) => {
    btn.addEventListener('click', () => scrollToRsvp(false));
  });

  document.querySelectorAll<HTMLElement>('[data-action="scroll-rsvp-reenroll"]').forEach((btn) => {
    btn.addEventListener('click', () => scrollToRsvp(true));
  });

  // Reading progress bar & active chapter spy
  const sections = ['chapter-vision', 'chapter-curriculum', 'chapter-admissions', 'chapter-venue']
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null);

  const updateScrollIndicators = (): void => {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
    if (progressBar) {
      progressBar.style.transform = `scaleX(${progress})`;
    }

    const scrollAnchor = window.scrollY + 140;
    let currentId = sections[0]?.id ?? 'chapter-vision';
    for (const sec of sections) {
      if (sec.offsetTop <= scrollAnchor) {
        currentId = sec.id;
      }
    }
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.dataset.section === currentId);
    });
  };

  window.addEventListener('scroll', updateScrollIndicators, { passive: true });
  updateScrollIndicators();

  // Subtle IntersectionObserver reveal
  const reveals = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in-view'));
  }
}

/* ============================================================================
   3. LIVE COUNTDOWN TO MARCH 17, 2027 ENTRANCE CEREMONY & .ICS EXPORT
   ============================================================================ */
function initCountdownAndCalendar(): void {
  const daysEl = document.getElementById('cdDays');
  const hoursEl = document.getElementById('cdHours');
  const minsEl = document.getElementById('cdMins');
  const secsEl = document.getElementById('cdSecs');
  const targetMs = new Date(ENTRANCE_TARGET_ISO).getTime();

  const tick = (): void => {
    const diff = Math.max(0, targetMs - Date.now());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
    if (minsEl) minsEl.textContent = String(mins).padStart(2, '0');
    if (secsEl) secsEl.textContent = String(secs).padStart(2, '0');
  };

  tick();
  window.setInterval(tick, 1000);
}

/* ============================================================================
   4. CURRICULUM FILTER TABS & TRANSIT ACCORDIONS
   ============================================================================ */
function initCurriculumAndAccordions(): void {
  const filterBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-curr-filter]'));
  const cards = Array.from(document.querySelectorAll<HTMLElement>('.curriculum-card'));
  const noteEl = document.getElementById('curriculumCountNote');

  const filterLabels: Record<string, string> = {
    all: '총 4개 핵심 운영 축 · 매주 수요일 오전 Pre-MBA 세션',
    part1: '제1부 핵심경영 · 경영 전략·혁신·리더십·HR·브랜드·마케팅 강연',
    part2: '제2부 액티브 러닝(狡兎三窟) · 밀착 토론과 현장 실무 중심 참여형 세션',
    ops: '학사·네트워크 혁신 · AX 시대 효율적 운영 및 교육 리더 연대',
  };

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selected = btn.dataset.currFilter ?? 'all';
      filterBtns.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });

      cards.forEach((card) => {
        const match = selected === 'all' || card.dataset.currCat === selected;
        card.classList.toggle('is-hidden', !match);
      });

      if (noteEl) {
        noteEl.textContent = filterLabels[selected] ?? filterLabels.all;
      }
    });
  });

  // Transit accordions
  const transitItems = Array.from(document.querySelectorAll<HTMLElement>('.transit-item'));
  transitItems.forEach((item) => {
    const trigger = item.querySelector<HTMLButtonElement>('.transit-trigger');
    trigger?.addEventListener('click', () => {
      const willOpen = !item.classList.contains('open');
      transitItems.forEach((other) => {
        other.classList.remove('open');
        other.querySelector('.transit-trigger')?.setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

/* ============================================================================
   5. QUICK COPY UTILITIES & LIGHTBOX MODAL
   ============================================================================ */
function initUtilitiesAndLightbox(): void {
  document.querySelectorAll<HTMLElement>('[data-action="copy-address"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void copyToClipboard(
        '서울특별시 성북구 안암로 145 고려대학교 운초우선교육관',
        '운초우선교육관 도로명 주소가 복사되었습니다.'
      );
    });
  });

  document.querySelectorAll<HTMLElement>('[data-action="copy-email"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void copyToClipboard('edugrad@korea.ac.kr', '행정팀 이메일(edugrad@korea.ac.kr)이 복사되었습니다.');
    });
  });

  document.querySelectorAll<HTMLElement>('[data-action="copy-share"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      void copyToClipboard(window.location.href, '제27기 미래교육 최고위과정 초대장 링크가 복사되었습니다.');
    });
  });

  // Lightbox
  const modal = document.getElementById('lightboxModal');
  const closeBtn = document.getElementById('lightboxCloseBtn');
  const imgEl = document.getElementById('lightboxImg') as HTMLImageElement | null;
  const captionEl = document.getElementById('lightboxCaption');

  const closeLightbox = (): void => {
    modal?.classList.remove('open');
  };

  document.querySelectorAll<HTMLImageElement>('[data-lightbox-src]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      if (!modal || !imgEl) return;
      imgEl.src = thumb.dataset.lightboxSrc ?? thumb.src;
      imgEl.alt = thumb.alt;
      if (captionEl) {
        captionEl.textContent = thumb.dataset.lightboxCaption ?? thumb.alt;
      }
      modal.classList.add('open');
    });
  });

  closeBtn?.addEventListener('click', closeLightbox);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeLightbox();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal?.classList.contains('open')) {
      closeLightbox();
    }
  });
}

/* ============================================================================
   6. INTERACTIVE CONSULTATION / APPLICATION FORM & DIGITAL PASS GENERATOR
   ============================================================================ */
function generatePassCode(): string {
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `KU-FEMP27-${randomPart}`;
}

function formatKoreanDateTime(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${d} ${hh}:${mm}`;
}

function admissionLabel(reEnroll: boolean): string {
  return reEnroll ? '재입학' : '신규 입학';
}

function buildPassSummaryText(pass: ApplicationPass): string {
  const typeLabel = pass.type === 'apply' ? '입학 지원 사전 접수' : '1:1 입학 상담 신청';
  const lines = [
    '[고려대학교 교육대학원 제27기 미래교육 최고위과정(KU-FEMP)]',
    `접수번호: ${pass.passCode}`,
    `신청구분: ${typeLabel}`,
    `입학구분: ${admissionLabel(pass.reEnroll === true)}`,
    `성명: ${pass.name}`,
    `소속/직위: ${pass.org}`,
    `연락처: ${pass.phone}`,
    `이메일: ${pass.email}`,
    `관심영역: ${pass.interest}`,
  ];
  if (pass.note.trim()) {
    lines.push(`문의사항: ${pass.note.trim()}`);
  }
  lines.push(`발급일시: ${pass.issuedAt}`);
  return lines.join('\n');
}

interface SubmitResult {
  ok: boolean;
  duplicate: boolean;
}

async function postToEndpoint(pass: ApplicationPass, consent: boolean, website: string): Promise<SubmitResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...pass, consent, website }),
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, duplicate: false };
    const json = (await res.json()) as { ok?: boolean; duplicate?: boolean };
    return { ok: json.ok === true, duplicate: json.ok === true && json.duplicate === true };
  } catch {
    return { ok: false, duplicate: false };
  } finally {
    window.clearTimeout(timer);
  }
}

function initRsvpPassForm(): void {
  const form = document.getElementById('rsvpForm') as HTMLFormElement | null;
  const passPanel = document.getElementById('rsvpPassPanel');
  const errorBox = document.getElementById('rsvpErrorMsg');
  const typeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-rsvp-type]'));

  const nameInput = document.getElementById('inputName') as HTMLInputElement | null;
  const orgInput = document.getElementById('inputOrg') as HTMLInputElement | null;
  const phoneInput = document.getElementById('inputPhone') as HTMLInputElement | null;
  const emailInput = document.getElementById('inputEmail') as HTMLInputElement | null;
  const interestSelect = document.getElementById('inputInterest') as HTMLSelectElement | null;
  const noteInput = document.getElementById('inputNote') as HTMLTextAreaElement | null;
  const admissionNewInput = document.getElementById('inputAdmissionNew') as HTMLInputElement | null;
  const admissionReturningInput = document.getElementById('inputAdmissionReturning') as HTMLInputElement | null;
  const passAdmissionEl = document.getElementById('passAdmissionDisplay');
  const consentInput = document.getElementById('inputConsent') as HTMLInputElement | null;
  const websiteInput = document.getElementById('inputWebsite') as HTMLInputElement | null;
  const submitBtn = form?.querySelector<HTMLButtonElement>('button[type="submit"]') ?? null;

  const passCodeEl = document.getElementById('passCodeDisplay');
  const passTypeEl = document.getElementById('passTypeDisplay');
  const passNameEl = document.getElementById('passNameDisplay');
  const passOrgEl = document.getElementById('passOrgDisplay');
  const passContactEl = document.getElementById('passContactDisplay');
  const passInterestEl = document.getElementById('passInterestDisplay');
  const passDateEl = document.getElementById('passDateDisplay');
  const passNoteEl = document.getElementById('passNoteDisplay');

  const mailtoBtn = document.getElementById('passMailtoBtn') as HTMLAnchorElement | null;
  const printBtn = document.getElementById('passPrintBtn');
  const copyBtn = document.getElementById('passCopyBtn');
  const editBtn = document.getElementById('passEditBtn');

  if (!form || !passPanel) return;

  // Status line inside the pass panel (created here to keep markup changes inside the form)
  const successBannerEl = document.getElementById('passSuccessBanner');
  const guideNoteEl = document.getElementById('passGuideNote');
  const defaultGuideText = guideNoteEl?.textContent ?? '';
  const SUCCESS_GUIDE_TEXT =
    '담당자가 입력하신 연락처로 안내드립니다. 이 확인증은 보관용입니다.';
  const passStatusEl = document.createElement('div');
  passStatusEl.className = 'form-error-msg';
  passStatusEl.setAttribute('role', 'alert');
  passPanel.insertBefore(passStatusEl, passPanel.firstChild);

  let selectedType: 'apply' | 'consult' = 'apply';
  let currentPass: ApplicationPass | null = null;

  const setType = (type: 'apply' | 'consult'): void => {
    selectedType = type;
    typeButtons.forEach((btn) => {
      const active = btn.dataset.rsvpType === type;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  typeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setType(btn.dataset.rsvpType === 'consult' ? 'consult' : 'apply');
    });
  });

  const renderPass = (pass: ApplicationPass, showFailure: boolean): void => {
    currentPass = pass;
    const typeLabel = pass.type === 'apply' ? '입학 지원 사전 접수' : '1:1 입학 상담 신청';

    if (passCodeEl) passCodeEl.textContent = pass.passCode;
    if (passTypeEl) passTypeEl.textContent = typeLabel;
    if (passAdmissionEl) passAdmissionEl.textContent = admissionLabel(pass.reEnroll === true);
    if (passNameEl) passNameEl.textContent = pass.name;
    if (passOrgEl) passOrgEl.textContent = pass.org;
    if (passContactEl) passContactEl.textContent = `${pass.phone} · ${pass.email}`;
    if (passInterestEl) passInterestEl.textContent = pass.interest;
    if (passDateEl) passDateEl.textContent = pass.issuedAt;
    if (passNoteEl) {
      if (pass.note.trim()) {
        passNoteEl.style.display = 'block';
        passNoteEl.textContent = `전달 사항: ${pass.note.trim()}`;
      } else {
        passNoteEl.style.display = 'none';
      }
    }

    if (mailtoBtn) {
      const subject = encodeURIComponent(
        `[제27기 미래교육 최고위과정] ${typeLabel} - ${pass.name} (${pass.passCode})`
      );
      const body = encodeURIComponent(buildPassSummaryText(pass));
      mailtoBtn.href = `mailto:edugrad@korea.ac.kr?subject=${subject}&body=${body}`;
    }

    if (passStatusEl) {
      const failed = showFailure && FORM_ENDPOINT.length > 0 && !pass.submitted;
      passStatusEl.textContent = failed
        ? '온라인 전송에 실패했습니다. 아래 "행정실 이메일로 보내기" 버튼으로 직접 보내 주세요.'
        : '';
      passStatusEl.classList.toggle('visible', failed);
    }

    // Banner, guide text and mail button emphasis follow the saved submit result
    const isSubmitted = pass.submitted === true;
    if (successBannerEl) successBannerEl.hidden = !isSubmitted;
    if (guideNoteEl) guideNoteEl.textContent = isSubmitted ? SUCCESS_GUIDE_TEXT : defaultGuideText;
    if (mailtoBtn) mailtoBtn.className = isSubmitted ? 'btn-outline' : 'btn-primary';

    form.style.display = 'none';
    passPanel.classList.add('visible');
  };

  // Restore saved pass if present
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as ApplicationPass;
      if (saved && saved.passCode && saved.name) {
        saved.submitted = saved.submitted === true;
        if (nameInput) nameInput.value = saved.name;
        if (orgInput) orgInput.value = saved.org;
        if (phoneInput) phoneInput.value = saved.phone;
        if (emailInput) emailInput.value = saved.email;
        if (interestSelect) interestSelect.value = saved.interest;
        if (noteInput) noteInput.value = saved.note;
        saved.reEnroll = saved.reEnroll === true;
        if (admissionNewInput) admissionNewInput.checked = !saved.reEnroll;
        if (admissionReturningInput) admissionReturningInput.checked = saved.reEnroll;
        setType(saved.type === 'consult' ? 'consult' : 'apply');
        renderPass(saved, false);
      }
    }
  } catch {
    // Ignore storage access errors
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = nameInput?.value.trim() ?? '';
    const org = orgInput?.value.trim() ?? '';
    const phone = phoneInput?.value.trim() ?? '';
    const email = emailInput?.value.trim() ?? '';
    const interest = interestSelect?.value ?? '';
    const note = noteInput?.value.trim() ?? '';
    const reEnroll = admissionReturningInput?.checked === true;

    const errors: string[] = [];
    if (!name) errors.push('성명을 입력해 주세요.');
    if (!org) errors.push('소속 기관·기업 및 직위를 입력해 주세요.');
    if (!phone || phone.replace(/[^0-9]/g, '').length < 9) {
      errors.push('올바른 연락처를 입력해 주세요.');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('올바른 이메일 주소를 입력해 주세요.');
    }
    if (!consentInput?.checked) errors.push('개인정보 수집·이용에 동의해 주세요.');

    if (errors.length > 0) {
      if (errorBox) {
        errorBox.textContent = errors[0];
        errorBox.classList.add('visible');
      }
      return;
    }

    errorBox?.classList.remove('visible');

    const newPass: ApplicationPass = {
      type: selectedType,
      name,
      org,
      phone,
      email,
      interest,
      note,
      reEnroll,
      passCode: currentPass?.passCode ?? generatePassCode(),
      issuedAt: formatKoreanDateTime(new Date()),
      submitted: false,
    };

    let issuedPass = newPass;
    let isDuplicate = false;
    if (FORM_ENDPOINT) {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '접수 중...';
      }
      const result = await postToEndpoint(newPass, true, websiteInput?.value ?? '');
      issuedPass = { ...newPass, submitted: result.ok };
      isDuplicate = result.duplicate;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '초대·접수 확인증 발급하기';
      }
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(issuedPass));
    } catch {
      // Ignore storage quota errors
    }

    renderPass(issuedPass, true);
    if (FORM_ENDPOINT && !issuedPass.submitted) {
      showToast('전송에 실패했습니다. 행정실 이메일 버튼으로 직접 보내 주세요.');
    } else if (isDuplicate) {
      showToast('이미 접수되었습니다. 담당자에게 전달된 신청입니다.');
    } else if (FORM_ENDPOINT) {
      showToast('신청이 접수되어 담당자에게 전달되었습니다.');
    } else {
      showToast('제27기 미래교육 최고위과정 초대·접수 확인증이 발급되었습니다.');
    }
  });

  printBtn?.addEventListener('click', () => {
    window.print();
  });

  copyBtn?.addEventListener('click', () => {
    if (!currentPass) return;
    void copyToClipboard(buildPassSummaryText(currentPass), '접수 확인증 내용이 클립보드에 복사되었습니다.');
  });

  editBtn?.addEventListener('click', () => {
    passPanel.classList.remove('visible');
    form.style.display = 'block';
    nameInput?.focus();
  });
}

/* ============================================================================
   7. CURRICULUM ARCHITECTURE MORPHING LOOP VISUALIZER (狡兎三窟 · PRE-MBA)
   ============================================================================ */
interface MorphPoint {
  x: number;
  y: number;
}

interface MorphAnchor {
  x: number;
  y: number;
  label: string;
}

interface MorphStageSpec {
  counter: string;
  eyebrow: string;
  title: string;
  sub: string;
  centerLabel: string;
  centerSub: string;
  sample: (count: number, radius: number, time: number) => MorphPoint[];
  anchors: (radius: number) => MorphAnchor[];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function initCurriculumMorphCanvas(): void {
  const canvas = document.getElementById('curriculumMorphCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const counterEl = document.getElementById('morphStageCounter');
  const eyebrowEl = document.getElementById('morphReadoutEyebrow');
  const titleEl = document.getElementById('morphReadoutTitle');
  const subEl = document.getElementById('morphReadoutSub');
  const stepBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-morph-step]'));
  const playToggleBtn = document.getElementById('morphPlayToggle');

  const POINT_COUNT = 96;
  const HOLD_MS = 2300;
  const MORPH_MS = 1450;
  const CYCLE_MS = HOLD_MS + MORPH_MS;

  const stages: MorphStageSpec[] = [
    {
      counter: '01 / 04',
      eyebrow: 'Stage 01 · 제1부 Pre-MBA 핵심 담론',
      title: '전략 · 혁신 · 리더십 · HR',
      sub: '경영 전략과 리더십의 네 축을 정립하는 최고 수준의 강연',
      centerLabel: 'Pre-MBA',
      centerSub: '제1부 핵심 담론',
      sample: (count, r, time) => {
        const pts: MorphPoint[] = [];
        const rot = time * 0.14;
        for (let i = 0; i < count; i++) {
          const theta = (i / count) * Math.PI * 2;
          // Architectural 4-axis astrolabe diamond
          const wave = 0.72 + 0.28 * Math.cos(4 * theta);
          const rad = r * wave;
          const a = theta + rot;
          pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
        }
        return pts;
      },
      anchors: (r) => [
        { x: 0, y: -r * 1.08, label: '경영 전략' },
        { x: r * 1.15, y: 0, label: '혁신' },
        { x: 0, y: r * 1.08, label: '리더십' },
        { x: -r * 1.15, y: 0, label: 'HR · 브랜드' },
      ],
    },
    {
      counter: '02 / 04',
      eyebrow: 'Stage 02 · 제2부 액티브 러닝 (狡兎三窟)',
      title: '狡兎三窟 · 3인 단위 밀착 토론',
      sub: '영리한 토끼가 세 개의 굴을 파듯, 3인이 모여 세 가지 전략적 대안을 모색',
      centerLabel: '狡兎三窟',
      centerSub: '교토삼굴 · 3인의 지혜',
      sample: (count, r, time) => {
        const pts: MorphPoint[] = [];
        const perRing = count / 3;
        const offsetDist = r * 0.46;
        const subRadius = r * 0.56;
        const drift = Math.sin(time * 0.9) * 0.05;
        for (let i = 0; i < count; i++) {
          const group = Math.floor(i / perRing);
          const localIdx = i % perRing;
          const baseAngle = -Math.PI / 2 + group * ((Math.PI * 2) / 3) + drift;
          const cx = Math.cos(baseAngle) * offsetDist;
          const cy = Math.sin(baseAngle) * offsetDist;
          const phi = (localIdx / perRing) * Math.PI * 2 + time * 0.25;
          pts.push({
            x: cx + Math.cos(phi) * subRadius,
            y: cy + Math.sin(phi) * subRadius,
          });
        }
        return pts;
      },
      anchors: (r) => [
        { x: 0, y: -r * 1.08, label: '제1굴 · 전략 대안' },
        { x: r * 1.04, y: r * 0.72, label: '제2굴 · 현장 검증' },
        { x: -r * 1.04, y: r * 0.72, label: '제3굴 · 실행 해법' },
      ],
    },
    {
      counter: '03 / 04',
      eyebrow: 'Stage 03 · 현장 실무 과제 해결',
      title: '집단지성 기반 실전 솔루션 통합',
      sub: '세 리더의 현장 경험이 하나의 실행 가능한 비즈니스 판단으로 수렴',
      centerLabel: '실전 해법',
      centerSub: 'Active Synthesis',
      sample: (count, r, time) => {
        const pts: MorphPoint[] = [];
        const rot = time * 0.22;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          // Flowing 3-lobed trefoil convergence curve
          const rad = r * (0.64 + 0.34 * Math.cos(3 * t));
          const a = t + rot;
          pts.push({
            x: Math.cos(a) * rad,
            y: Math.sin(a) * rad,
          });
        }
        return pts;
      },
      anchors: (r) => [
        { x: 0, y: -r * 1.08, label: '현장 진단' },
        { x: r * 1.06, y: r * 0.66, label: 'AX 적용' },
        { x: -r * 1.06, y: r * 0.66, label: '최적 의사결정' },
      ],
    },
    {
      counter: '04 / 04',
      eyebrow: 'Stage 04 · 프리미엄 교육 리더 네트워크',
      title: 'Next Intelligence 교우 연대',
      sub: '40명 정예 27기 원우와 26년 동문이 함께 여는 미래교육 생태계',
      centerLabel: 'KU-FEMP',
      centerSub: '27th Network',
      sample: (count, r, time) => {
        const pts: MorphPoint[] = [];
        const rot = -time * 0.1;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          // 12-node harmonic architectural lattice ring
          const rad = r * (0.86 + 0.1 * Math.cos(12 * t));
          const a = t + rot;
          pts.push({
            x: Math.cos(a) * rad,
            y: Math.sin(a) * rad,
          });
        }
        return pts;
      },
      anchors: (r) => [
        { x: 0, y: -r * 1.08, label: '제27기 정예 원우' },
        { x: r * 1.12, y: 0, label: '고려대 교우회' },
        { x: 0, y: r * 1.08, label: '재입학 선배 원우' },
        { x: -r * 1.12, y: 0, label: '지속적 통찰' },
      ],
    },
  ];

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isPlaying = !prefersReducedMotion;
  let currentStage = prefersReducedMotion ? 1 : 0;
  let targetStage = currentStage;
  let stageElapsed = 0;
  let manualMorphStart = -1;
  let manualFromStage = currentStage;
  let lastTimestamp = performance.now();
  let width = 0;
  let height = 0;

  let lastReadoutIdx = -1;

  const updateReadout = (idx: number): void => {
    if (idx === lastReadoutIdx) return;
    lastReadoutIdx = idx;
    const spec = stages[idx];
    if (!spec) return;
    if (counterEl) counterEl.textContent = spec.counter;
    if (eyebrowEl) eyebrowEl.textContent = spec.eyebrow;
    if (titleEl) titleEl.textContent = spec.title;
    if (subEl) subEl.textContent = spec.sub;

    stepBtns.forEach((btn) => {
      const active = Number(btn.dataset.morphStep) === idx;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  };

  const syncPlayButton = (): void => {
    if (!playToggleBtn) return;
    playToggleBtn.textContent = isPlaying ? '일시정지' : '자동 재생';
    playToggleBtn.setAttribute('aria-pressed', String(!isPlaying));
  };

  const resize = (): void => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(240, rect.width);
    height = Math.max(260, rect.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
  } else {
    window.addEventListener('resize', resize);
  }

  stepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextIdx = Number(btn.dataset.morphStep ?? 0);
      if (nextIdx === targetStage) return;
      manualFromStage = currentStage;
      targetStage = nextIdx;
      manualMorphStart = performance.now();
      stageElapsed = 0;
      updateReadout(nextIdx);
    });
  });

  playToggleBtn?.addEventListener('click', () => {
    isPlaying = !isPlaying;
    syncPlayButton();
  });

  updateReadout(currentStage);
  syncPlayButton();

  const drawFrame = (now: number): void => {
    const dt = Math.min(64, now - lastTimestamp);
    lastTimestamp = now;
    const timeSec = now * 0.001;

    let fromIdx = currentStage;
    let toIdx = currentStage;
    let blend = 0;

    if (manualMorphStart >= 0) {
      const progress = Math.min(1, (now - manualMorphStart) / 900);
      fromIdx = manualFromStage;
      toIdx = targetStage;
      blend = easeInOutCubic(progress);
      if (progress >= 1) {
        currentStage = targetStage;
        manualMorphStart = -1;
        stageElapsed = 0;
      }
    } else if (isPlaying) {
      stageElapsed += dt;
      if (stageElapsed >= CYCLE_MS) {
        stageElapsed -= CYCLE_MS;
        currentStage = (currentStage + 1) % stages.length;
        targetStage = currentStage;
        updateReadout(currentStage);
      }
      if (stageElapsed > HOLD_MS) {
        fromIdx = currentStage;
        toIdx = (currentStage + 1) % stages.length;
        blend = easeInOutCubic((stageElapsed - HOLD_MS) / MORPH_MS);
        if (blend > 0.55) {
          updateReadout(toIdx);
        }
      }
    }

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.41;
    const radius = Math.min(width * 0.27, height * 0.31, 108);

    // Subtle architectural coordinate rings & crosshairs
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(231, 213, 181, 0.11)';
    ctx.lineWidth = 1;

    [0.52, 0.88, 1.18].forEach((mult) => {
      ctx.beginPath();
      ctx.arc(0, 0, radius * mult, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(-radius * 1.38, 0);
    ctx.lineTo(radius * 1.38, 0);
    ctx.moveTo(0, -radius * 1.28);
    ctx.lineTo(0, radius * 1.28);
    ctx.stroke();

    // Sample & morph 96 unified points
    const ptsA = stages[fromIdx].sample(POINT_COUNT, radius, timeSec);
    const ptsB = stages[toIdx].sample(POINT_COUNT, radius, timeSec);
    const morphed: MorphPoint[] = new Array(POINT_COUNT);

    for (let i = 0; i < POINT_COUNT; i++) {
      morphed[i] = {
        x: ptsA[i].x + (ptsB[i].x - ptsA[i].x) * blend,
        y: ptsA[i].y + (ptsB[i].y - ptsA[i].y) * blend,
      };
    }

    // Soft crimson architectural fill glow
    const grad = ctx.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius * 1.15);
    grad.addColorStop(0, 'rgba(180, 34, 46, 0.34)');
    grad.addColorStop(0.55, 'rgba(140, 21, 21, 0.14)');
    grad.addColorStop(1, 'rgba(140, 21, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Subtle harmonic chords linking opposite / triadic points
    ctx.strokeStyle = 'rgba(231, 213, 181, 0.13)';
    ctx.lineWidth = 0.8;
    const stride = POINT_COUNT / 3;
    for (let i = 0; i < POINT_COUNT; i += 8) {
      const p1 = morphed[i];
      const p2 = morphed[(i + stride) % POINT_COUNT];
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Draw the 3 continuous morphing segments (seamless for triad & closed loops alike)
    const segLen = POINT_COUNT / 3;
    const isTriadHeavy = (fromIdx === 1 && blend < 0.7) || (toIdx === 1 && blend > 0.3);

    ctx.lineWidth = 1.75;
    for (let g = 0; g < 3; g++) {
      const start = g * segLen;
      ctx.beginPath();
      for (let j = 0; j < segLen; j++) {
        const pt = morphed[start + j];
        if (j === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      if (isTriadHeavy) {
        ctx.closePath();
      } else {
        const nextPt = morphed[(start + segLen) % POINT_COUNT];
        ctx.lineTo(nextPt.x, nextPt.y);
      }
      ctx.strokeStyle = g === 1 ? 'rgba(231, 213, 181, 0.92)' : 'rgba(245, 239, 230, 0.78)';
      ctx.stroke();
    }

    // Secondary delicate inner echo contour
    ctx.beginPath();
    for (let i = 0; i < POINT_COUNT; i++) {
      const pt = morphed[i];
      const ex = pt.x * 0.76;
      const ey = pt.y * 0.76;
      if (i === 0) ctx.moveTo(ex, ey);
      else ctx.lineTo(ex, ey);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(186, 44, 54, 0.58)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3 gliding luminous tracer nodes traveling along the morphing path
    for (let k = 0; k < 3; k++) {
      const idxFloat = ((timeSec * 14 + k * (POINT_COUNT / 3)) % POINT_COUNT + POINT_COUNT) % POINT_COUNT;
      const i0 = Math.floor(idxFloat);
      const i1 = (i0 + 1) % POINT_COUNT;
      const frac = idxFloat - i0;
      const tx = morphed[i0].x + (morphed[i1].x - morphed[i0].x) * frac;
      const ty = morphed[i0].y + (morphed[i1].y - morphed[i0].y) * frac;

      ctx.beginPath();
      ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#F5EFE6';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tx, ty, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(231, 213, 181, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Active stage label & Hanja emblem in center
    const dominantIdx = blend > 0.5 ? toIdx : fromIdx;
    const dominantAlpha = blend === 0 ? 1 : Math.abs(blend - 0.5) * 2;
    const activeSpec = stages[dominantIdx];

    ctx.globalAlpha = 0.25 + dominantAlpha * 0.75;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '600 18px "Noto Serif KR", "Cormorant Garamond", serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(activeSpec.centerLabel, 0, -7);

    ctx.font = '400 10.5px "Noto Sans KR", sans-serif';
    ctx.fillStyle = '#E7D5B5';
    ctx.fillText(activeSpec.centerSub, 0, 13);

    // Anchor node labels around perimeter
    const anchors = activeSpec.anchors(radius);
    ctx.font = '500 11px "Noto Sans KR", sans-serif';
    anchors.forEach((anc) => {
      ctx.fillStyle = 'rgba(245, 239, 230, 0.86)';
      ctx.fillText(anc.label, anc.x, anc.y);
    });

    ctx.restore();
    window.requestAnimationFrame(drawFrame);
  };

  window.requestAnimationFrame(drawFrame);
}

/* ============================================================================
   INIT ALL MODULES
   ============================================================================ */
document.addEventListener('DOMContentLoaded', () => {
  initOpeningCurtain();
  initNavigation();
  initCountdownAndCalendar();
  initCurriculumAndAccordions();
  initCurriculumMorphCanvas();
  initUtilitiesAndLightbox();
  initRsvpPassForm();
});
