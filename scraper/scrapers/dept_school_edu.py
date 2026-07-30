"""
School Education Department Scraper (schooleducation.tn.gov.in)
Covers: Pudhumai Penn, CM Breakfast, Free Bicycle, Free Laptop, Free Uniforms, Tamil Pudhalvan
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from base_scraper import BaseScraper
from config import SOURCES


class SchoolEducationScraper(BaseScraper):

    BASE_URL    = SOURCES["school_education"]["base_url"]
    SUBPAGES    = ["/en/welfareschemes", "/en/schemes", "/welfareschemes", "/schemes"]

    def __init__(self):
        super().__init__("SchoolEducationDept", "tn_school_edu")

    def scrape(self) -> list[dict]:
        schemes = []
        seen = set()

        for sub in self.SUBPAGES:
            soup = self.get_soup(f"{self.BASE_URL}{sub}")
            if not soup:
                continue
            for s in self._extract(soup):
                k = s["name"].lower().strip()
                if k not in seen:
                    seen.add(k)
                    schemes.append(s)
            if schemes:
                break

        if not schemes:
            schemes = self._fallback()

        return schemes

    def _extract(self, soup) -> list[dict]:
        results = []
        items = soup.select(".scheme, .welfare-scheme, li.scheme-item, article")
        if not items:
            content = soup.select_one("main, .content-area")
            items = content.find_all(["h2", "h3"]) if content else []

        for item in items:
            name = self.text_from(item.select_one("h2,h3,h4,a") or item)
            if not name or len(name) < 5:
                continue
            link = item.find("a")
            url  = self.absolute_url(self.BASE_URL, link["href"]) if link and link.get("href") else self.BASE_URL
            results.append({
                "name":        name,
                "description": self.text_from(item.select_one("p,.description")),
                "ministry":    "Department of School Education, Tamil Nadu",
                "official_url": url,
                "sector":      "Education",
                "helpline":    "1800-102-8198",
            })
        return results

    def _fallback(self) -> list[dict]:
        return [
            {
                "name": "Pudhumai Penn Scheme",
                "description": "Monthly stipend of ₹1,000 for girls who studied Classes 6–12 in Tamil Nadu government schools and are now in government colleges.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "₹1,000 per month throughout higher education",
                "benefits_amount": "₹1,000/month",
                "eligibility_text": "Girl students who studied Class 6–12 in TN govt schools, currently in government college/polytechnic/ITI.",
                "required_documents": ["Aadhaar Card", "Govt School TC (Class 6–12)", "College Enrollment Certificate", "Bank Passbook", "Community Certificate"],
                "official_url": "https://pudhumaipenn.tn.gov.in",
                "application_url": "https://pudhumaipenn.tn.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Chief Minister's Breakfast Scheme",
                "description": "Free nutritious breakfast (idli/upma/pongal) for students of Classes 1–8 in all Tamil Nadu government schools.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "Free breakfast on all school days — idli, upma, or pongal with sambar.",
                "benefits_amount": "Free daily breakfast",
                "eligibility_text": "Students enrolled in Classes 1–8 in Tamil Nadu government schools.",
                "required_documents": ["School enrollment (automatic)"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Free Bicycle Scheme",
                "description": "Free bicycle for Class 9 government school students to improve school attendance and reduce commute difficulties.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "One free bicycle per eligible student",
                "benefits_amount": "Free bicycle",
                "eligibility_text": "Students in Class 9 at Tamil Nadu government schools.",
                "required_documents": ["School Enrollment Certificate", "Aadhaar Card"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Free Laptop Scheme",
                "description": "Free laptops for students from Tamil Nadu government schools joining government colleges and polytechnics.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "One free laptop per eligible student on college admission",
                "benefits_amount": "Free laptop",
                "eligibility_text": "Students from TN government schools joining government arts & science colleges, polytechnics or ITIs.",
                "required_documents": ["Aadhaar Card", "Govt School TC", "College Enrollment Certificate"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Tamil Pudhalvan Scheme",
                "description": "Monthly scholarship for meritorious students from Tamil medium government schools.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "₹500–₹2,000 per month based on class and performance",
                "benefits_amount": "₹500–₹2,000/month",
                "eligibility_text": "Students studying in Tamil medium in TN government schools with high academic marks.",
                "required_documents": ["School ID", "Mark Sheet", "Community Certificate", "Bank Passbook"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Free Uniform Scheme",
                "description": "Free school uniforms provided annually to all students in Tamil Nadu government schools.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "2 sets of free school uniforms per year",
                "benefits_amount": "Free school uniforms",
                "eligibility_text": "All students enrolled in Tamil Nadu government schools.",
                "required_documents": ["School Enrollment (automatic)"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
            {
                "name": "Free Textbook Scheme",
                "description": "Free textbooks for all students studying in Tamil Nadu government schools from Class 1 to 12.",
                "ministry": "Department of School Education, Tamil Nadu",
                "benefits_text": "Complete set of free textbooks for all government school students",
                "benefits_amount": "Free textbooks",
                "eligibility_text": "All students in Classes 1–12 in Tamil Nadu government schools.",
                "required_documents": ["School Enrollment (automatic)"],
                "official_url": "https://www.tnschools.gov.in",
                "application_url": "https://www.tnschools.gov.in",
                "helpline": "1800-102-8198",
                "sector": "Education",
            },
        ]


if __name__ == "__main__":
    scraper = SchoolEducationScraper()
    results = scraper.run()
    print(f"\nScraped {len(results)} schemes from School Education Department")
