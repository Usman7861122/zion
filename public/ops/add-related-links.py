#!/usr/bin/env python3
"""ZION PT: add a "Related reading" block (3 links) to each older article and fix the title ending.
Safe by default: it only PRINTS what it would do. Add --apply to write. A backup of each file is saved first.
Usage:
  python3 add-related-links.py --only rib-subluxations-are-they-real --only severs-disease          (preview)
  python3 add-related-links.py --only rib-subluxations-are-they-real --apply                          (test on one page)
  python3 add-related-links.py --apply                                                                (all articles)
  python3 add-related-links.py --restore                                                              (put the backups back)
"""
import sys, os, re, shutil, html, argparse
ROOT = "/var/www/zionpt-legacy"
BACKUP = os.path.expanduser("~/backup-legacy-articles")
ARTICLES = [["10-reasons-to-see-a-pelvic-health-physical-therapist-after-c-section", "10 Reasons to See a Pelvic Health Physical Therapist after C-Section", "w"], ["106-2", "Abdominophrenic Dyssynergia and Pelvic Floor Dysfunction: A Case Study", "a"], ["5-exercises-to-re-establish-core-strength-after-vaginal-delivery-or-c-section", "5 Exercises to Re-establish Core Strength after Vaginal Delivery or C-Section", "w"], ["5-tips-to-relieve-plantar-fasciitis", "5 Tips to Relieve Plantar Fasciitis", "o"], ["8-things-you-should-know-about-trigger-point-dry-needling-intramuscular-manual-therapy-tpdn", "8 Things You Should Know about Trigger Point Dry Needling (Intramuscular Manual Therapy, TPDN)", "o"], ["abdomino-phrenic-dyssynergia-a-holistic-approach", "Abdomino-phrenic Dyssynergia: A Holistic Approach", "a"], ["about-constipation", "About Constipation", "a"], ["all-things-acl-anterior-cruciate-ligament", "All Things ACL (Anterior Cruciate Ligament)", "o"], ["am-i-peeing-too-much", "Am I Peeing too Much?", "a"], ["anterior-hip-pain-snapping-hip-syndrome-in-dancers", "Anterior Hip Pain/Snapping Hip Syndrome in Dancers", "o"], ["are-you-an-a-pooper", "Are You an A+ Pooper?", "a"], ["attention-male-cyclists-10-signs-its-time-to-speak-to-a-pelvic-floor-pt", "Attention Male Cyclists: 10 Signs It’s Time to Speak to a Pelvic Floor PT", "m"], ["autism-spectrum-disorder-asd", "Autism Spectrum Disorder (ASD)", "k"], ["benign-paroxysmal-positional-vertigo-bppv", "Benign Paroxysmal Positional Vertigo (BPPV)", "v"], ["blood-flow-restriction-training", "Blood Flow Restriction Training", "o"], ["cerebral-palsy-cp-awareness", "Cerebral Palsy (CP) Awareness", "k"], ["developmental-coordination-disorder", "Developmental Coordination Disorder", "k"], ["dry-needling-for-tight-neck-muscles-near-me-targeted-relief-for-chronic-neck-pain-stiffness", "Dry Needling for Tight Neck Muscles Near Me: Targeted Relief for Chronic Neck Pain & Stiffness", "o"], ["e-sports-preventing-orthopedic-injuries-and-improving-performance-in-video-games", "E-Sports: Preventing Orthopedic Injuries and Improving Performance in Video Games", "o"], ["endometriosis-more-than-just-bad-periods", "Endometriosis: More Than Just “Bad Periods”", "w"], ["endometriosis-the-invisible-disease", "Endometriosis: The Invisible Disease", "w"], ["exercises-for-ehlers-danlos-syndrome-eds", "Exercises for Ehlers-Danlos Syndrome (EDS)", "e"], ["hamstring-tendinitis-vs-hamstring-syndrome", "Hamstring Tendinitis Vs. Hamstring Syndrome", "o"], ["how-can-pediatric-physical-therapy-help-children-with-core-strength", "How Can Pediatric Physical Therapy Help Children with Core Strength?", "k"], ["how-diet-can-affect-your-bladder", "How Diet Can Affect Your Bladder", "a"], ["how-do-i-know-if-a-physical-therapy-clinic-is-right-for-me", "How Do I Know If a Physical Therapy Clinic Is Right for Me?", "g"], ["how-to-stretch-at-your-desk", "How to Stretch at Your Desk!", "g"], ["hypermobility-spectrum-disorder-hsd-what-you-should-know", "Hypermobility Spectrum Disorder (HSD): What You Should Know", "e"], ["iliotibial-band-syndrome-itbs", "Iliotibial Band Syndrome (ITBS)", "o"], ["joint-replacement-survival-guide", "Joint Replacement Survival Guide", "o"], ["juvenile-arthritis", "Juvenile Arthritis", "k"], ["labral-tears-in-dancers", "Labral Tears in Dancers", "o"], ["medial-tibial-stress-syndrome", "Medial Tibial Stress Syndrome", "o"], ["momstrong-workout-baby-edition", "MomStrong Workout: Baby Edition", "w"], ["obturator-internus-oi-dysfunction", "Obturator Internus (OI) Dysfunction", "w"], ["osgood-schlatters-disease-the-role-of-physical-therapy-in-recovery", "Osgood-Schlatter’s Disease: The Role of Physical Therapy in Recovery", "k"], ["pain-with-sex-during-menopause-understanding-and-overcoming-intimacy-challenges", "Pain with Sex During Menopause: Understanding and Overcoming Intimacy Challenges", "w"], ["patellofemoral-pain-syndrome", "Patellofemoral Pain Syndrome", "o"], ["pelvic-floor-physical-therapy-after-birth", "Pelvic Floor Physical Therapy After Birth", "w"], ["pelvic-organ-prolapse-pop", "Pelvic Organ Prolapse (POP)", "w"], ["physical-therapy-after-breast-cancer-surgery", "Physical Therapy after Breast Cancer Surgery", "g"], ["physical-therapy-telehealth-visits-what-can-be-accomplished", "Physical Therapy Telehealth Visits: What Can Be Accomplished?", "g"], ["plantar-fasciitis-in-runners-how-physical-therapy-can-help", "Plantar Fasciitis in Runners: How Physical Therapy Can Help", "o"], ["post-prostate-surgery-problems", "Post Prostate Surgery Problems?", "m"], ["post-prostatectomy-physical-therapy", "Post-Prostatectomy Physical Therapy", "m"], ["postnatal-core-separation-assessment-on-the-uws-restoring-your-abdominal-strength-after-childbirth", "Postnatal Core Separation Assessment on the UWS: Restoring Your Abdominal Strength After Childbirth", "w"], ["rib-subluxations-are-they-real", "Rib Subluxations: Are They Real?", "o"], ["running-safely-during-a-pandemic", "Running Safely During a Pandemic", "o"], ["running-strong-through-the-trimesters-a-therapists-perspective", "Running Strong Through the Trimesters: A Therapist’s Perspective", "w"], ["severs-disease", "Sever’s Disease", "k"], ["sharp-tailbone-pain-when-sitting-how-upper-east-side-physical-therapy-restores-comfort", "Sharp Tailbone Pain When Sitting? How Upper East Side Physical Therapy Restores Comfort", "o"], ["should-my-child-be-strength-training", "Should My Child Be Strength Training?", "k"], ["spina-bifida", "Spina Bifida", "k"], ["stress-urinary-incontinence-with-crossfit-athletes", "Stress Urinary Incontinence with CrossFit Athletes", "w"], ["symphysis-pubis-dysfunction-pain-during-or-post-pregnancy", "Symphysis Pubis Dysfunction: Pain During or Post Pregnancy?", "w"], ["the-4th-trimester-redefining-postpartum-care", "The 4th Trimester: Redefining Postpartum Care", "w"], ["the-balanced-runner", "The Balanced Runner", "o"], ["the-female-pelvic-floor-adapted-from-herman-and-wallace-institute", "The Female Pelvic Floor (Adapted from Herman and Wallace Institute)", "w"], ["the-male-pelvic-floor-muscles", "The Male Pelvic Floor Muscles", "m"], ["tips-for-optimal-posture-while-working-from-home", "Tips for Optimal Posture While Working From Home", "g"], ["top-10-ways-to-prepare-for-the-corporate-challenge", "Top 10 Ways to Prepare for the Corporate Challenge", "o"], ["top-5-warm-up-exercises-for-dancers", "Top 5 Warm-Up Exercises for Dancers", "o"], ["training-the-importance-of-rest", "Training: The Importance of Rest", "o"], ["what-can-i-anticipate-after-my-bladder-surgery", "What Can I Anticipate After My Bladder Surgery?", "a"], ["what-is-a-pinched-nerve", "What is a “pinched nerve”?", "o"], ["what-to-expect-after-bladder-surgery", "What to Expect After Bladder Surgery", "a"], ["what-to-expect-tpical-visit", "What to Expect During Your Visit", "g"], ["what-to-know-about-ehlers-danlos-syndrome-eds", "What to Know About Ehler’s Danlos Syndrome (EDS)", "e"], ["yoga-and-osteoporosis", "Yoga and Osteoporosis", "g"], ["your-pelvic-floor-in-the-times-of-covid-19", "Your Pelvic Floor in the Times of COVID-19", "w"]]
SERVICE = {"w": ("/services/womens-health/", "Women’s health physical therapy"), "m": ("/services/mens-health/", "Men’s pelvic health physical therapy"),
  "e": ("/services/ehlers-danlos-syndrome/", "Ehlers-Danlos syndrome physical therapy"), "v": ("/services/vestibular-rehabilitation/", "Vestibular rehabilitation for dizziness"),
  "o": ("/services/orthopedic-physical-therapy/", "Orthopedic physical therapy"), "a": ("/services/pelvic-floor-physical-therapy-for-men-and-women/", "Pelvic floor physical therapy"),
  "k": ("/services/", "All Zion physical therapy services"), "g": ("/services/", "All Zion physical therapy services")}
MARK = "<!-- zion-related -->"

def service_for(slug, title, g):
    t = (slug + " " + title).lower()
    if "dyssynergia" in t or slug == "106-2": return ("/services/abdomino-phrenic-dyssynergia/", "Abdomino-phrenic dyssynergia therapy")
    if "dry-needling" in slug: return ("/services/dry-needling/", "Dry needling in Jersey City and Westport")
    if "running" in t or "runner" in t: return ("/services/advanced-running-analysis/", "Advanced running analysis")
    return SERVICE[g]

def related(i):
    slug, title, g = ARTICLES[i]
    same = [a for a in ARTICLES if a[2] == g and a[0] != slug]
    same.sort(key=lambda a: a[0])
    # pick 2 neighbours of this article in its topic (stable, no random)
    pos = sum(1 for a in same if a[0] < slug)
    picks = [same[(pos + k) % len(same)] for k in range(2)] if len(same) >= 2 else same
    return picks

def block(i):
    slug, title, g = ARTICLES[i]
    sv = service_for(slug, title, g)
    items = ['<li><a href="%s">%s</a></li>' % sv]
    for s, t, _ in related(i): items.append('<li><a href="/%s/">%s</a></li>' % (s, html.escape(t)))
    return MARK + '<aside style="max-width:48rem;margin:3rem auto;padding:0 1rem"><h2 style="font-size:1.5rem">Related reading</h2><ul>' + "".join(items) + '</ul></aside>'

def new_title(t):
    t2 = re.sub(r"\s*[-–]\s*Zion Physical therapy\s*$", "", t, flags=re.I)
    if t2 == t: return t
    cand = t2 + " | Zion PT"
    return cand if len(html.unescape(cand)) <= 60 else t2

def process(i, apply):
    slug = ARTICLES[i][0]
    p = os.path.join(ROOT, slug, "index.html")
    if not os.path.isfile(p): print("MISSING", slug); return
    h = open(p, encoding="utf-8").read(); o = h
    if MARK not in h:
        b = block(i)
        for tag in ("</article>", "</main>", "<footer", "</body>"):
            k = h.rfind(tag)
            if k != -1: h = h[:k] + b + h[k:]; where = tag; break
        else: print("NO PLACE", slug); return
    else: where = "(already has block)"
    def fix(m): return m.group(1) + new_title(m.group(2)) + m.group(3)
    h = re.sub(r"(<title>)([^<]*)(</title>)", fix, h, count=1)
    h = re.sub(r'(<meta property="og:title" content=")([^"]*)(")', fix, h, count=1)
    print(("WRITE " if apply and h != o else "would change ") + slug, "| block before", where, "|", re.search(r"<title>([^<]*)", h).group(1))
    if apply and h != o:
        d = os.path.join(BACKUP, slug); os.makedirs(d, exist_ok=True)
        if not os.path.exists(os.path.join(d, "index.html")): shutil.copy2(p, os.path.join(d, "index.html"))
        open(p, "w", encoding="utf-8").write(h)

def restore():
    for slug, _, _ in ARTICLES:
        b = os.path.join(BACKUP, slug, "index.html")
        if os.path.isfile(b): shutil.copy2(b, os.path.join(ROOT, slug, "index.html")); print("restored", slug)

ap = argparse.ArgumentParser(); ap.add_argument("--apply", action="store_true"); ap.add_argument("--restore", action="store_true"); ap.add_argument("--only", action="append")
a = ap.parse_args()
if a.restore: restore(); sys.exit()
for i, (s, _, _) in enumerate(ARTICLES):
    if a.only and s not in a.only: continue
    process(i, a.apply)
