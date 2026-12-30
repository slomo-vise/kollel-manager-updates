'use strict';
// The Hebrew wording. The program writes in English inside, and this turns what is shown into Hebrew.
// One self-contained function, because the page uses it too. Names, phone numbers and messages to donors are left alone.
function makeHe() {
  const months = { Tishrei: 'תשרי', Cheshvan: 'חשון', Kislev: 'כסלו', Teves: 'טבת', Shevat: 'שבט', Adar: 'אדר', 'Adar I': 'אדר א׳', 'Adar II': 'אדר ב׳', Nissan: 'ניסן', Iyar: 'אייר', Sivan: 'סיון', Tammuz: 'תמוז', Av: 'אב', Elul: 'אלול' };
  const parshiyos = { Bereishis: 'בראשית', Noach: 'נח', 'Lech Lecha': 'לך לך', Vayeira: 'וירא', 'Chayei Sarah': 'חיי שרה', Toldos: 'תולדות', Vayeitzei: 'ויצא', Vayishlach: 'וישלח', Vayeishev: 'וישב', Mikeitz: 'מקץ', Vayigash: 'ויגש', Vayechi: 'ויחי',
    Shemos: 'שמות', "Va'eira": 'וארא', Bo: 'בא', Beshalach: 'בשלח', Yisro: 'יתרו', Mishpatim: 'משפטים', Terumah: 'תרומה', Tetzaveh: 'תצוה', 'Ki Sisa': 'כי תשא', Vayakhel: 'ויקהל', Pekudei: 'פקודי', Vayikra: 'ויקרא', Tzav: 'צו', Shemini: 'שמיני', Tazria: 'תזריע', Metzora: 'מצרע',
    'Acharei Mos': 'אחרי מות', Kedoshim: 'קדשים', Emor: 'אמור', Behar: 'בהר', Bechukosai: 'בחקתי', Bamidbar: 'במדבר', Naso: 'נשא', "Beha'aloscha": 'בהעלתך', Shelach: 'שלח', Korach: 'קרח', Chukas: 'חקת', Balak: 'בלק', Pinchas: 'פינחס', Matos: 'מטות', Masei: 'מסעי',
    Devarim: 'דברים', "Va'eschanan": 'ואתחנן', Eikev: 'עקב', "Re'eh": 'ראה', Shoftim: 'שופטים', 'Ki Seitzei': 'כי תצא', 'Ki Savo': 'כי תבוא', Nitzavim: 'נצבים', Vayeilech: 'וילך', "Ha'azinu": 'האזינו' };
  const yomTov = { 'Rosh Hashana': 'ראש השנה', 'Yom Kippur': 'יום הכיפורים', 'Chol Hamoed Sukkos': 'חול המועד סוכות', Sukkos: 'סוכות', 'Shemini Atzeres': 'שמיני עצרת', 'Simchas Torah': 'שמחת תורה', 'Pesach, first days': 'פסח, ימים ראשונים', 'Chol Hamoed Pesach': 'חול המועד פסח', 'Pesach, last days': 'פסח, ימים אחרונים', Shavuos: 'שבועות' };
  const letters = n => { // 20 -> כ׳, 787 -> תשפ״ז
    let s = '';
    for (const [v, l] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']]) while (n >= v) { if (n === 15 || n === 16) { s += n === 15 ? 'טו' : 'טז'; n = 0; break; } s += l; n -= v; }
    return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
  };
  const year = y => letters(y % 1000);

  const exact = {};
  `Kollel Manager=מנהל הכולל
Home=ראשי
1. Turn on 2-Step Verification=1. הפעלת אימות דו-שלבי
2. Make an app password=2. עשיית סיסמת אפליקציה
Receipt=קבלה
Receipts=קבלות
Receipt given=ניתנה קבלה
1 receipt to send=קבלה אחת לשלוח
One receipt for all=קבלה אחת על הכול
Wants receipts=מבקש קבלות
Wants a receipt for every donation=מבקש קבלה על כל תרומה
This is what donors see on a receipt.=כך יראה התורם על גבי הקבלה.
Charity number, if there is one=מספר הצדקה (Charity), אם יש
Thank you line=דברי תודה
Send to=לשלוח אל
Save this on the donor's page=לשמור זאת בדף התורם
Receipt sent.=הקבלה נשלחה.
That donation was not found.=התרומה לא נמצאה.
One receipt can only be for one donor.=קבלה אחת אינה אלא לתורם אחד.
Save and send to fundraiser=שמור ושלח לראש הכולל
Send to fundraiser=שלח לראש הכולל
Send all to fundraiser=שלח את כולם לראש הכולל
Add the fundraiser first, with a mobile number or email.=הוסף תחילה את ראש הכולל, עם מספר נייד או דוא״ל.
Add fundraiser=הוסף ראש כולל
Fundraiser=ראש כולל
Send=שלח
Copy=העתק
Copied.=הועתק.
It could not be copied.=אי אפשר להעתיק.
Counts as 1 text=נחשב הודעה אחת
You can press Copy and paste it into WhatsApp or an email.=אפשר ללחוץ "העתק" ולהדביק ב-WhatsApp או בדוא״ל.
Some money has not been matched to a donor yet, so someone on this list may have paid. Check first.=יש מעות שעדיין לא נתברר מי נתנן, ואפשר שמישהו ברשימה זו כבר שילם. בדוק תחילה.
Sent to the fundraiser.=נשלח לראש הכולל.
Choose the fundraiser.=בחר את ראש הכולל.
There is nothing to send.=אין מה לשלוח.
That message is too long.=ההודעה ארוכה מדי.
This fundraiser has no email address. Add it in Settings.=לראש הכולל הזה אין כתובת דוא״ל. הוסף אותה ב"הגדרות".
Send a test to yourself=שלח ניסיון לעצמך
One sample reminder goes to you only. Donors are not touched, and Test mode stays on.=תזכורת אחת לדוגמה תישלח אליך בלבד. לתורמים לא נשלח דבר, ומצב ניסיון נשאר כמות שהוא.
Your mobile=הטלפון הנייד שלך
Your email address=כתובת הדוא״ל שלך
Send test=שלח ניסיון
Test sent. Check that it arrived.=הניסיון נשלח. בדוק אם הגיע.
Test message=הודעת ניסיון
Enter a mobile number.=כתוב מספר נייד.
Total=סך הכול
See all=הראה הכול
To sort out=דברים הטעונים בירור
This year's pledges=התחייבויות השנה
Pledged=התחייבו
Received=נתקבל
Owed now=חייבים עתה
Owes now=חייב עתה
Standing orders to check=הוראות קבע לבדיקה
Not due yet=עדיין לא הגיע זמנו
Kollel payments this week=תשלומי הכולל בשבוע זה
Still to pay=נשאר לשלם
Latest donations=תרומות אחרונות
Check bank=לבדוק בבנק
Owes=חייב
Back to donors=חזרה לתורמים
Print statement=הדפסת חשבון
Edit=תיקון
Statement=חשבון
Details=פרטים
Donation=תרומה
Balance=יתרה
Cancelled donations=תרומות שנתבטלו
Contact=פרטי קשר
No=לא
Previous week=שבוע קודם
Next week=שבוע הבא
Text messages=הודעות לטלפון
Call list=רשימת החייבים
Donors=תורמים
Donations=תרומות
Kollel payments=תשלומי הכולל
Bring in a file=הכנסת קובץ
Messages=הודעות
Settings=הגדרות
Update=עדכון
Update ready=יש עדכון
Update now=עדכן עתה
Updating...=מעדכן...
Later=לאחר זמן
Reminders are paused.=התזכורות מעוכבות לפי שעה.
Some money below has not been matched to a donor, so someone who has paid could be chased by mistake.=יש להלן מעות שלא נתברר מי נתנן, ואפשר שתישלח תזכורת בטעות למי שכבר שילם.
Test mode is on.=מצב ניסיון פועל.
Reminders are written in Messages but not sent. Turn this off in Settings when you are happy with them.=התזכורות נרשמות ב"הודעות" ואינן נשלחות. לאחר שתראה שהכול כשורה, בטל זאת ב"הגדרות".
Whose Stripe payments are these?=ממי באו התשלומים האלה דרך Stripe?
No name=בלא שם
(no name)=(בלא שם)
Choose donor=בחר תורם
Choose=בחר
Not a donation=אינה תרומה
Sorted=נתברר
Donors behind=תורמים שנשארו חייבים
Total outstanding=סך כל החובות
Owed to the kollel now=מה שחייבים עתה לאברכים
Nothing has been recorded for these donors, so they are not being chased. Load your bank, Fundd or AHT statement in=לא נרשם שום תשלום מן התורמים האלה, ולכן אין שולחים להם תזכורות. הכנס את דף החשבון מהבנק, מ-Fundd או מ-AHT במסך
, or add what came in.=, או הוסף מה שנתקבל.
Show them=הראה אותם
Nothing new is asked for until you open the donor and enter the pledge for the next year.=לא יתבקש סכום חדש עד שתפתח את התורם ותכתוב את התחייבותו לשנה הבאה.
Who is behind=מי נשאר חייב
Check for new texts and payments=בדוק אם באו הודעות ותשלומים חדשים
Donor=תורם
Behind by=חייב
Last donation=תרומה אחרונה
Last reminder=תזכורת אחרונה
None=אין
Everyone is up to date.=כולם שילמו מה שהגיע זמנו.
No donors yet. Go to=עדיין אין תורמים. עבור למסך
to load your list, or add them in=כדי להכניס את הרשימה, או הוסף אותם במסך
Print=הדפסה
Save as Excel file (CSV)=שמירה כקובץ אקסל (CSV)
Everyone who is behind, for the fundraiser to phone or visit.=כל מי שנשאר חייב, כדי שראש הכולל יתקשר אליו או יבקר אצלו.
Phone=טלפון
Address=כתובת
Left on pledge=הנותר מן ההתחייבות
Automatic reminder=תזכורת הנשלחת מאליה
Turned off=מבוטל
Text=הודעה לטלפון
Email=דוא״ל
Text and Email=הודעה לטלפון ודוא״ל
No, please call=אין, נא להתקשר
Nobody is behind.=אין מי שנשאר חייב.
Search=חיפוש
Show=הצג
All donors=כל התורמים
Behind=חייבים
No mobile or email=אין נייד או דוא״ל
Standing order=הוראת קבע
Not active=אינו פעיל
Add donor=הוסף תורם
Code=קוד
Name=שם
Phone and email=טלפון ודוא״ל
Pledge=התחייבות
Paid=שולם
Status=מצב
Standing order, check bank=הוראת קבע, יש לבדוק בבנק
Up to date=שילם כראוי
Nobody to show.=אין את מי להראות.
Put back=השב למקומו
Cancel=בטל
Add a donation=הוספת תרומה
Amount (£)=סכום (£)
Date=תאריך
How=אופן התשלום
Not stated=לא נתפרש
Cash=מזומן
Bank=בנק
Voucher=שובר
Cheque=המחאה
Card=כרטיס אשראי
Add=הוסף
Group by=סדר לפי
No groups=בלא חלוקה
Parsha=פרשה
Jewish month=חודש עברי
Jewish year=שנה עברית
All years=כל השנים
All months=כל החודשים
All parshiyos=כל הפרשיות
Amount=סכום
Came from=מהיכן בא
No donations to show.=אין תרומות להראות.
Typed in=נכתב ביד
Kollel=כולל
Morning=בוקר
Afternoon=אחר הצהרים
All paid=שולם הכול
Earned (£)=מגיע (£)
Paid (£)=שולם (£)
Paid on=תאריך תשלום
Owed in total=סך כל החוב
Not set=לא נקבע
Week=שבוע
Add people below, and they will appear here every week.=הוסף אברכים למטה, והם ייראו כאן בכל שבוע.
Change what someone earned if it was not the usual amount. This only records payments. You still make them yourself.=אם המגיע לאברך אינו כסכום הרגיל, שנה אותו. כאן רק רושמים את התשלומים, והתשלום עצמו נעשה על ידך.
People in the kollel=אברכי הכולל
Add person=הוסף אברך
Seder=סדר
Usual week=סכום שבועי רגיל
Nobody yet.=עדיין אין איש.
Use this for your Google Sheet (File, Download, Microsoft Excel), the fundraiser's Excel, and Fundd or AHT statements. You see everything before it is saved.=כאן מכניסים את גיליון Google (קובץ, הורדה, Microsoft Excel), את האקסל של ראש הכולל ואת דפי החשבון מ-Fundd או מ-AHT. תראה הכול קודם השמירה.
File=קובץ
(no heading)=(בלא כותרת)
Usual weekly amount=סכום שבועי רגיל
Owed to them at the start=מה שהיו חייבים לו בתחילה
Name (or surname)=שם (או שם משפחה)
First name or initials, if separate=שם פרטי או ראשי תיבות, אם נכתב לבדו
Pledge for the year=התחייבות לשנה
House number=מספר בית
Road=רחוב
First half of postcode=חלק ראשון של המיקוד
Second half of postcode=חלק שני של המיקוד
First month=חודש ראשון
Day due=יום הפירעון
Owed from before=חוב מקודם
Donor name (or surname)=שם התורם (או שם משפחה)
First name, if separate=שם פרטי, אם נכתב לבדו
How it was paid=כיצד שולם
What is in it?=מה יש בקובץ?
List of donors=רשימת תורמים
Donations received=תרומות שנתקבלו
Sheet=גיליון
Row with the headings=שורת הכותרות
How is it laid out?=כיצד הקובץ מסודר?
One donation on each row=תרומה אחת בכל שורה
A column for each month=עמודה לכל חודש וחודש
Paid through, if the file does not say=דרך מה שולם, אם לא נכתב בקובץ
Not split=בלא חלוקה
How they are paid=כיצד משלמים להם
First month of the pledge year, if the file does not say=החודש הראשון של שנת ההתחייבות, אם לא נכתב בקובץ
Year, if the months do not say=שנה, אם לא נכתבה אצל החודשים
Which column is which?=מה יש בכל עמודה?
Not in the file=אינו בקובץ
Month columns=עמודות החודשים
Show me what will happen=הראה לי מה ייעשה
Who are these?=מי אלה?
Choose the donor and I will remember it next time.=בחר את התורם, והדבר ייזכר לפעם הבאה.
Leave out=אל תכניס
Use these choices=קבע כפי שבחרתי
Row=שורה
What will happen=מה ייעשה
Left out:=לא נכנס:
Skip:=מדלגים:
When=מתי
Who=מי
Message=הודעה
Result=מה עלה בה
No messages yet.=עדיין אין הודעות.
In=נכנסת
Out=יוצאת
Sent=נשלחה
TEST: not sent=ניסיון: לא נשלחה
Not a fundraiser: nothing recorded=אינו ראש כולל: לא נרשם דבר
Text messages are not connected=ההודעות לטלפון אינן מחוברות
Email is not connected=הדוא״ל אינו מחובר
They replied STOP, so texts are blocked=השיב STOP, ולכן אין שולחים לו הודעות
Failed: no connection to the text service=לא עלה בידינו: אין חיבור לשירות ההודעות
Connected=מחובר
Not connected=לא מחובר
Reminders=תזכורות
Kollel name=שם הכולל
Mode=מצב
Test: do not send=ניסיון: שלא לשלוח
Live: send to donors=למעשה: לשלוח לתורמים
Send by=לשלוח על ידי
Text and email=הודעה לטלפון ודוא״ל
Text only=הודעה לטלפון בלבד
Email only=דוא״ל בלבד
Days late before a reminder=כמה ימי איחור קודם התזכורת
Days between reminders=כמה ימים בין תזכורת לתזכורת
Largest donation by text (£)=התרומה הגדולה ביותר על ידי הודעה (£)
Text message=הודעה לטלפון
{name}, {amount} and {kollel} are filled in=‎{name}‎ (שם), ‎{amount}‎ (סכום) ו-‎{kollel}‎ (כולל) מתמלאים מאליהם
Extra dates with no reminders=ימים נוספים שאין שולחים בהם תזכורות
Shabbos and Yom Tov are automatic. Write others like 2027-03-23, 2027-08-12=בשבת קודש וביום טוב אין שולחים לעולם. ימים אחרים כותבים כך: ‎2027-03-23, 2027-08-12
Save=שמור
Pledge months=חודשי ההתחייבות
This decides when each part of a pledge falls due, and so who is behind. Nothing changes until you choose another and press Save. A pledge itself never gets bigger.=בזה נקבע מתי מגיע זמנו של כל חלק מן ההתחייבות, וממילא מי נשאר חייב. לא ישתנה דבר עד שתבחר באופן אחר ותלחץ "שמור". ההתחייבות עצמה לעולם אינה גדלה.
Fundraisers=ראשי כולל
Only these phones can text donations in, like=רק מן הטלפונים האלה אפשר לשלוח הודעה על תרומה, כגון
Remove=הסר
Mobile=נייד
Connect=חבר
Twilio phone number=מספר הטלפון ב-Twilio
For Gmail, turn on 2-Step Verification and make an app password in your Google account.=ב-Gmail יש להפעיל אימות דו-שלבי, ולעשות "סיסמת אפליקציה" בחשבון Google שלך.
Email address=כתובת דוא״ל
App password=סיסמת אפליקציה
Mail server=שרת דואר
Port=פורט
In Stripe, make a=ב-Stripe יש לעשות
restricted key=מפתח מוגבל (restricted key)
with only=ובו רשות אחת בלבד:
. The program can then see payments but cannot move money.=. כך התוכנה רואה את התשלומים ואינה יכולה להעביר מעות.
Restricted key=מפתח מוגבל
Bring in payments from=הכנס תשלומים מתאריך
Your records=הרישומים שלך
Kept only on this computer, in=שמורים במחשב הזה בלבד, בתיקייה
. A copy is saved each day in its=. בכל יום נשמר העתק בתיקייה
folder, and the last 30 are kept. Copy that folder to a USB stick or cloud drive regularly.=– ושלושים ההעתקים האחרונים נשמרים. העתק את התיקייה הזאת מזמן לזמן לדיסק נייד.
Close=סגור
Pledge for the year (£)=התחייבות לשנה (£)
First month of the pledge year=החודש הראשון של שנת ההתחייבות
Day of the month due=יום הפירעון בחודש
Owed from before (£)=חוב מקודם (£)
Pays by standing order=משלם על ידי הוראת קבע
Active=פעיל
Send reminders=לשלוח תזכורות
Next year=השנה הבאה
This pledge year runs from=שנת ההתחייבות היא מ-
to=עד
New pledge for the year (£)=התחייבות חדשה לשנה (£)
Start the next year=התחל את השנה הבאה
None yet.=עדיין אין.
Usual weekly amount (£)=סכום שבועי רגיל (£)
Owed to them at the start (£)=מה שהיו חייבים לו בתחילה (£)
Use a minus if they were paid ahead=אם שילמו לו מראש, כתוב מינוס
Checked.=נבדק.
Saved.=נשמר.
The program did not answer.=התוכנה לא השיבה.
The program is not running.=התוכנה אינה פועלת.
The program has stopped. Open it again.=התוכנה פסקה מלפעול. פתח אותה שוב.
The update did not start. Your records are safe. Close the program completely, open it again, and tell Claude if it still does not update.=העדכון לא התחיל. הרישומים שלך שמורים. סגור את התוכנה לגמרי ופתח אותה שוב, ואם עדיין אינה מתעדכנת הודע ל-Claude.
Your records are copied first and stay on this computer. It takes a few seconds.=תחילה נעשה העתק של הרישומים, והם נשארים במחשב הזה. הדבר נמשך רגעים אחדים.
Your records are copied first and stay on this computer. It takes a few seconds. Keep the black window open.=תחילה נעשה העתק של הרישומים, והם נשארים במחשב הזה. הדבר נמשך רגעים אחדים. השאר את החלון השחור פתוח.
Enter a name.=כתוב את השם.
Enter the pledge for the year.=כתוב את ההתחייבות לשנה.
The day due must be between 1 and 31.=יום הפירעון צריך להיות בין 1 ל-31.
Choose the first month.=בחר את החודש הראשון.
The amount owed from before is not a number.=החוב מקודם אינו מספר.
That phone number does not look right.=מספר הטלפון אינו נראה נכון.
That email address does not look right.=כתובת הדוא״ל אינה נראית נכונה.
That donor was not found.=התורם לא נמצא.
Enter the new pledge for the year.=כתוב את ההתחייבות החדשה לשנה.
Choose the donor.=בחר את התורם.
Enter the amount.=כתוב את הסכום.
Check the date.=בדוק את התאריך.
The weekly amount is not a number.=הסכום השבועי אינו מספר.
The amount owed at the start is not a number.=החוב שבתחילה אינו מספר.
Choose Fundd, AHT, Cash or Bank.=בחר Fundd, AHT, מזומן או בנק.
That payment was not found.=התשלום לא נמצא.
That is not an amount.=אין זה סכום.
Choose which column has the name.=בחר באיזו עמודה כתוב השם.
One of the amounts is not a number=אחד הסכומים אינו מספר
This name is in the file twice=השם כתוב בקובץ פעמיים
Two donors already have this name=כבר יש שני תורמים ששמם כך
No pledge=אין התחייבות
One of the month columns is not a month.=אחת מעמודות החודשים אינה חודש.
Choose the date and amount columns.=בחר את עמודות התאריך והסכום.
Looks like a total=נראה כשורת סך הכול
There is an amount but no name=יש סכום ואין שם
More than one donor has this name=יש יותר מתורם אחד ששמו כך
No donor with this name=אין תורם ששמו כך
Money out, not a donation=מעות שיצאו, ואינן תרומה
The date is in the future=התאריך עדיין לא הגיע
Check the three boxes. The Account SID starts with AC.=בדוק את שלושת המקומות. ה-Account SID מתחיל ב-AC.
Could not reach Twilio. Check the internet connection.=אי אפשר להגיע ל-Twilio. בדוק את החיבור לאינטרנט.
Twilio refused those details.=‏Twilio לא קיבל את הפרטים האלה.
That number is not on your Twilio account.=המספר הזה אינו בחשבון ה-Twilio שלך.
Fill in all the email boxes.=מלא את כל הפרטים של הדוא״ל.
The email account refused those details. For Gmail you need an app password, not your normal password.=חשבון הדוא״ל לא קיבל את הפרטים. ב-Gmail צריך סיסמת אפליקציה, ולא הסיסמה הרגילה.
Use a restricted key that can only read charges. It starts with rk_.=יש להשתמש במפתח מוגבל שאינו יכול אלא לראות תשלומים. הוא מתחיל ב-rk_.
Choose the date to start from.=בחר מאיזה תאריך להתחיל.
Enter a name and a valid mobile number.=כתוב שם ומספר נייד נכון.
That number is already on the list.=המספר הזה כבר נמצא ברשימה.
The days and the largest donation must be whole numbers.=הימים והתרומה הגדולה ביותר צריכים להיות מספרים שלמים.
Enter the kollel name first.=כתוב תחילה את שם הכולל.
Choose one of the options.=בחר אחד מן האופנים.
Connect text messages or Stripe in Settings first.=חבר תחילה את ההודעות או את Stripe ב"הגדרות".
It is already checking. Try again in a minute.=הבדיקה כבר נעשית. נסה שוב בעוד רגע.
It is checking messages just now. Try again in a minute.=התוכנה בודקת עתה את ההודעות. נסה שוב בעוד רגע.
Unknown action.=פעולה שאינה ידועה.
That file is too big.=הקובץ גדול מדי.
Use an .xlsx or .csv file. In Google Sheets choose File > Download > Microsoft Excel.=יש להשתמש בקובץ xlsx או csv. ב-Google Sheets בחר קובץ, הורדה, Microsoft Excel.
That file could not be read. Open it in Excel, save it again as .xlsx, and retry.=אי אפשר לקרוא את הקובץ. פתח אותו באקסל, שמור אותו שוב כ-xlsx ונסה שנית.
Could not reach the place updates come from. Check the internet and try again.=אי אפשר להגיע למקום העדכונים. בדוק את האינטרנט ונסה שוב.
No updates have been put out yet.=עדיין לא יצאו עדכונים.
The update notice could not be read. Try again later.=אי אפשר לקרוא את הודעת העדכון. נסה שוב לאחר זמן.
You already have the newest version.=כבר יש לך הגרסה החדשה ביותר.
This update needs a new program file. Ask for it in the Claude chat.=לעדכון הזה צריך קובץ התקנה חדש. בקש אותו בשיחה עם Claude.
The download did not come out right, so it was not used. Try again in a few minutes.=ההורדה לא עלתה כראוי, ולכן לא השתמשו בה. נסה שוב בעוד רגעים אחדים.
The new version is damaged, so it was not used. Tell Claude in the chat.=הגרסה החדשה פגומה, ולכן לא השתמשו בה. הודע זאת ל-Claude בשיחה.
The program was updated to Jewish dates and parshiyos. A backup of your records was made first:=התוכנה עודכנה לתאריכי ישראל ולפרשיות. קודם לכן נעשה העתק של הרישומים:
Test mode was turned back on. Turn it off in Settings when you have checked everything.=מצב ניסיון הופעל שוב. בטל אותו ב"הגדרות" לאחר שתבדוק הכול.
The prepared lists were not loaded, because this program already has records in it. Nothing was changed.=הרשימות המוכנות לא הוכנסו, כי כבר יש רישומים בתוכנה. לא נשתנה דבר.
These donors are behind but some messages did not go:=התורמים האלה נשארו חייבים, וחלק מן ההודעות לא נשלחו:
Yes=כן
Pledge year starts=תחילת שנת ההתחייבות
Pledge year starts (ordinary date)=תחילת שנת ההתחייבות (תאריך לועזי)
Pledge year ends=סוף שנת ההתחייבות
Pledge year ends (ordinary date)=סוף שנת ההתחייבות (תאריך לועזי)
Jewish date=תאריך עברי
Ordinary date=תאריך לועזי
Method=אופן התשלום
From=מהיכן בא
Cancelled=בוטל
Earned=מגיע
Paid on (ordinary date)=תאריך תשלום (לועזי)
Week starting (ordinary date)=תחילת השבוע (לועזי)
Last donation (ordinary date)=תרומה אחרונה (לועזי)
12 ordinary months=12 חודשים לועזיים
Jewish months, 13 smaller parts in a leap year=חודשי ישראל, ובשנה מעוברת 13 חלקים קטנים יותר
Jewish months, 12 parts, nothing due in Adar I=חודשי ישראל, 12 חלקים, ואין פירעון באדר א׳`.split('\n').forEach(l => { const i = l.indexOf('='); exact[l.slice(0, i)] = l.slice(i + 1); });

  const iso = s => '\u2068' + s + '\u2069'; // keeps English inside a Hebrew line in one piece
  const people = { donors: 'תורמים', people: 'אברכים', donations: 'תרומות' };
  const near = [', from the Jewish month already running when the pledge began (July 2026: Tammuz)', ', from the next Rosh Chodesh (July 2026: Av)'];
  const amt = '(£[\\d,.]+)', P = (re, f) => [new RegExp('^' + re + '$'), f];
  const patterns = [
    P('Received in (.+)', (_, m) => `נתקבל בחודש ${months[m] || m}`),
    P('(\\d+) standing orders to check', '$1 הוראות קבע לבדיקה'), P(amt + ' should be in by now', '$1 היו ראויים להתקבל עד עתה'),
    P('(\\d+) pledge years have finished', '$1 שנות התחייבות נשלמו'), P('Behind ' + amt, 'חייב $1'), P('1 donation', 'תרומה אחת'), P('(\\d+) donations', '$1 תרומות'),
    P('from 1 donation', 'מתרומה אחת'), P('from (\\d+) donations', 'מ-$1 תרומות'),
    P('Showing the newest 500 of (\\d+)\\. Use the filters.*', 'נראות כאן 500 התרומות האחרונות מתוך $1. כדי למצוא קודמות להן, בחר למעלה פרשה, חודש או שנה. סך הכול כולל את כולן.'),
    P('(Kollel payments): (.+)', (_, a, b) => `${exact[a]}: ${he(b)}`), P('(.+), 1 person', (_, m) => `${how(m)}, אברך אחד`), P('(.+), (\\d+) people', (_, m, n) => `${how(m)}, ${n} אברכים`),
    P(amt + ' paid', '$1 שולמו'), P(amt + ' ahead', '$1 שולמו מראש'), P('Paid to (.+)', 'שולם ל-$1'), P('Paid (.+)', 'שולם: $1'), P('Earned (.+)', 'מגיע ל-$1'), P('How (.+) is paid', 'כיצד משלמים ל-$1'),
    P('(\\d+) to save, (\\d+) to skip, (\\d+) with a problem', 'לשמור: $1, לדלג: $2, צריכים בירור: $3'), P('Save (\\d+) (donors|people|donations)', (_, n, k) => `שמור ${n} ${people[k]}`), P('Saved (\\d+)\\.', 'נשמרו $1.'),
    P('Maybe (.+)', (_, l) => 'אולי ' + l.split(' or ').join(' או ')), P('The (\\d+) with a problem will be left out\\.( Reminders.*)?', (_, n, r) => `${n} הצריכים בירור לא ייכנסו.${r ? ' התזכורות יתעכבו עד שתסמן אותם "נתברר" במסך "ראשי".' : ''}`),
    P('([A-Z]): \\(no heading\\)', '$1: (בלא כותרת)'), P('(Text messages|Email|Stripe)( \\(Twilio\\))?', (_, a) => ({ 'Text messages': 'הודעות לטלפון (Twilio)', Email: 'דוא״ל', Stripe: 'Stripe' })[a]),
    P('(\\d+) donors behind today, ' + amt + ' in total(\\. In use now)?', (_, n, a, u) => `${n} תורמים חייבים היום, ${a} בסך הכול${u ? '. כך נוהגים עתה' : ''}`),
    P('This pledge year runs from (.+)', (_, d) => `שנת ההתחייבות היא מ-${he(d)}`), P('to (\\d.+)', (_, d) => `עד ${he(d)}`),
    P(', with ' + amt + ' left to pay\\. Anything unpaid carries over\\.', ', ונשארו $1 לשלם. מה שלא שולם עובר לשנה הבאה.'),
    P('Send (\\d+) chosen to fundraiser', 'שלח $1 שנבחרו לראש הכולל'), P('Counts as (\\d+) texts', 'נחשב $1 הודעות'), P('Only the first (\\d+) of (\\d+) texts were sent\\. (.+)', (_, a, b, c) => `נשלחו רק ${a} מתוך ${b} הודעות. ${he(c)}`),
    P('(\\d+) receipts to send', '$1 קבלות לשלוח'),
    P('Version (\\d+) is ready', 'גרסה $1 מוכנה'), P('You have the newest version \\((\\d+)\\)\\.', 'יש לך הגרסה החדשה ביותר ($1).'),
    P('File: (.+)', 'קובץ: $1'), P('Text: (.+)', 'הודעה: $1'), P('Failed: (.+)', 'לא נשלחה: $1'),
    P('(New donor|Update): (.+) for the year(, standing order)?(?:(, no phone number)|, phone number not valid \\((.*?)\\))?(?:, email not valid \\((.*)\\))?', (_, a, m, so, no, ph, em) => `${a === 'Update' ? 'עדכון' : 'תורם חדש'}: ${m} לשנה${so ? ', הוראת קבע' : ''}${no ? ', אין מספר טלפון' : ''}${ph ? `, מספר טלפון שאינו נכון (${ph})` : ''}${em ? `, דוא״ל שאינו נכון (${em})` : ''}`),
    P('(.+) is already in', (_, a) => `${he(a)} כבר רשום`), P('(.+) \\(the rest of ' + amt + ' is already in\\)', (_, a, b) => `${he(a)} (שאר הסכום מתוך ${b} כבר רשום)`),
    P('(?:(\\d{4}-\\d\\d): )?"(.*)" is not an amount', (_, m, v) => `${m ? m + ': ' : ''}${iso('"' + v + '"')} אינו סכום`), P('(\\d{4}-\\d\\d) is in the future', '$1 עדיין לא הגיע'), P('Date not understood: "(.*)"', 'התאריך אינו מובן: "$1"'), P('First month not understood: (.*)', 'החודש הראשון אינו מובן: $1'),
    P('1 line\\(s\\) in (.+) were left out:', 'שורה אחת בקובץ $1 לא נכנסה:'),
    P('(\\d+) line\\(s\\) in (.+) were left out:', '$1 שורות בקובץ $2 לא נכנסו:'), P('Row (\\d+) (.*?): (.+)', (_, n, w, d) => `שורה ${n}, ${w === '(no name)' ? '(בלא שם)' : iso(w)}: ${he(d)}`),
    P('Text from (.+):', 'הודעה מאת $1:'), P('The reply to (.+) was not sent \\((.+)\\):', (_, a, b) => `התשובה אל ${a} לא נשלחה (${he(b)}):`),
    P('Stripe refund: (.+) now counts as ' + amt + '\\.', 'החזר ב-Stripe: $1 נחשב עתה $2.'), P('Stripe payment from (.+) on (.+) is in ([A-Z]+), not pounds\\. Please type it in yourself\\.', (_, w, d, c) => `תשלום ב-Stripe מאת ${w} בתאריך ${he(d)} הוא ב-${c}, לא בלירות. נא לכתוב אותו ביד.`),
    P('(Texts|Stripe payments) could not be checked: (.+)', (_, a, e) => `${a === 'Texts' ? 'אי אפשר לבדוק את ההודעות' : 'אי אפשר לבדוק את תשלומי Stripe'}: ${e}`), P('Stripe refused that key: (.+)', '‏Stripe לא קיבל את המפתח: $1'),
    P('Something went wrong: (.+)', 'אירעה תקלה: $1'), P('The place updates come from is not answering \\((\\d+)\\).*', 'מקום העדכונים אינו משיב ($1). נסה שוב לאחר זמן.'),
    P('5[789]\\d\\d', y => year(+y)),
  ];
  const how = m => m === 'Method not set' ? 'אופן התשלום לא נקבע' : he(m);
  const any = o => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
  const dates = new RegExp(`\\b(\\d{1,2}) (${any(months)}) (5\\d{3})\\b`, 'g'), monthYear = new RegExp(`^(${any(months)})(?: (5\\d{3}))?(?: / (${any(months)}) (5\\d{3}))?$`);
  const week = new RegExp(`^(?:Parshas (${any(parshiyos)})(?:-(${any(parshiyos)}))?|(${any(yomTov)}))(?: (5\\d{3}))?$`);
  function line(s) {
    if (!/[A-Za-z]|^5\d{3}$/.test(s)) return s;
    if (Object.hasOwn(exact, s)) return exact[s];
    let m = week.exec(s); if (m) return (m[1] ? 'פרשת ' + parshiyos[m[1]] + (m[2] ? '-' + parshiyos[m[2]] : '') : yomTov[m[3]]) + (m[4] ? ' ' + year(+m[4]) : '');
    m = monthYear.exec(s); if (m) return months[m[1]] + (m[2] ? ' ' + year(+m[2]) : '') + (m[3] ? ` / ${months[m[3]]} ${year(+m[4])}` : '');
    for (const e of near) if (s.endsWith(e)) return line(s.slice(0, -e.length)) + (e === near[0] ? ', מהחודש העברי שכבר התחיל כשהתחילה ההתחייבות (יולי 2026: תמוז)' : ', מראש חודש הבא (יולי 2026: אב)');
    for (const [re, f] of patterns) if (re.test(s)) return dated(s.replace(re, f));
    return dated(s);
  }
  const dated = s => s.replace(dates, (_, d, m, y) => `${letters(+d)} ${months[m]} ${year(+y)}`).replace(/^([א-ת״׳ ]+) to (?=[א-ת])/, '$1 עד ').replace(/^(\d\d\/\d\d\/\d{4}) to (?=\d)/, '$1 עד ')
    .replace(new RegExp(`(^|[^\\w])(${any(months)}) (5\\d{3})\\b`, 'g'), (_, a, m, y) => `${a}${months[m]} ${year(+y)}`);
  /** Hebrew for anything the program shows, line by line. What it does not know stays as it is. */
  const he = s => String(s).split('\n').map(l => { const t = l.trim(); return t ? l.replace(t, () => line(t)) : l; }).join('\n');
  return he;
}
module.exports = { makeHe, he: makeHe() };
