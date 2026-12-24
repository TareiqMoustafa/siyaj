/* SIYAJ — word lists and layouts used by the analysis engine and generator. */
(function (root) {
  'use strict';
  const words = (s) => Array.from(new Set(s.trim().split(/\s+/)));

  // Ordered roughly by popularity: position is used as the guess rank.
  const common = words(`
    123456 password 123456789 12345 12345678 qwerty 1234567 111111 1234567890 123123
    abc123 1234 password1 iloveyou 1q2w3e4r 000000 qwerty123 zaq12wsx dragon sunshine
    princess letmein 654321 monkey 27653 1qaz2wsx 123321 qwertyuiop superman asdfghjkl
    trustno1 baseball football welcome shadow ashley jesus michael ninja mustang
    password123 adobe123 admin admin123 login master photoshop zxcvbnm hello charlie
    donald freedom whatever qazwsx passw0rd starwars batman access flower hottie
    daniel andrew joshua thomas matthew anthony robert richard chocolate soccer hunter
    killer ginger jordan harley ranger jennifer george test guest 121212 666666 777777
    888888 999999 abcdef abcabc pass123 welcome123 user123 test123 demo123 lovely
    computer michelle jessica pepper 11111111 131313 7777777 maggie 159753 aaaaaa
    liverpool chelsea arsenal barcelona realmadrid messi ronaldo pokemon naruto
    google samsung iphone facebook secret summer winter internet love pass root
    123qwe q1w2e3r4 112233 555555 1111 2000 123654 987654321 741852963 147258369
    asd123 qwe123 a123456 123456a aa123456 123abc 1234qwer zxcv1234 p@ssw0rd changeme
  `);

  const english = words(`
    able acid acre actor adult agent alarm album alert alien alive alley allow alloy alone alpha
    amber angel anger angle ankle apple april apron arbor arena argue armor arrow artist aside
    asset atlas atom audio autumn avoid award aware axis bacon badge bagel baker balance bamboo
    banana banjo banner barber barn barrel basil basin basket batch beach beacon beam bean bear
    beard beast beaver bee beetle belt bench berry bike birch bird bishop bison blade blank
    blanket blaze blend bless blink block bloom blossom blue board boat bold bolt bone bonus book
    boost booth border bottle bounce bowl brain brake branch brass brave bread breeze brick bride
    bridge brief bright brisk broad bronze brook broom brother brown brush bubble bucket buddy
    budget buffalo bugle build bulb bundle bunker burger burst bus bush butter button cabin cable
    cactus cadet cage cake calm camel camera camp canal candle candy canoe canvas canyon captain
    carbon card cargo carpet carrot cart carve castle cat catch cattle cause cave cedar celery
    cell cello cement chain chair chalk champion chance change chapel chapter charm chart chase
    cheap check cheek cheer cheese chef cherry chess chest chicken chief child chili chime
    chimney chin chip choice choir chord chrome chunk cider cigar cinema circle circus citrus
    city civil claim clam clamp clap clash class claw clay clean clear clerk clever cliff climb
    clinic clip cloak clock close cloth cloud clover clown club clue coach coal coast coat cobra
    cocoa coconut code coffee coil coin cold collar colony color column comet comfort comic
    common compass concert cook cool copper coral cord core cork corn corner cotton couch cougar
    count country county couple course cousin cover cow coyote cozy crab crack cradle craft crane
    crash crater crawl crayon cream credit creek crew cricket crisp critic crop cross crow crowd
    crown crumb crust crystal cube cuckoo cuff culture cup cupid curb curious current curtain
    curve cushion custom cycle cylinder daisy damp dance danger daring dark dart dash data date
    dawn day deal dear debate decade decent deck decor deep deer degree delta demand denim
    dentist depth deputy derby desert design desk detail device dew diagram dial diamond diary
    dice diesel diet digital dinner dinosaur direct dirt disc dish distance ditch dive divide
    dizzy dock doctor dog doll dolphin domain dome donkey donor door dose dot double dough dove
    dozen draft dragon drain drama draw dream dress drift drill drink drive drop drum dry duck
    duet dune dusk dust duty dwarf eager eagle early earn earth easel east easy echo eclipse
    edge edit editor effort egg eight either elbow elder electric elegant element elephant elite
    elm ember emblem emerald emerge emotion empire employ empty enable end energy engine enjoy
    enough enrich enter entire entry envelope equal equator equip era erase error escape essay
    estate evening event ever every exact exam example excel excess excite exist exit exotic
    expand expect expert explain express extra eye fable fabric face fact fade faint fair faith
    falcon fall fame family famous fan fancy fantasy farm fashion fast father fatigue fault
    feather feature federal fee feed feel fence fern ferry festival fetch fever few fiber field
    fig figure file film filter final finch find fine finger finish fire firm first fiscal fish
    fit fix flag flame flash flask flat flavor flee fleet flight flint float flock floor flour
    flower fluid flush flute fly foam focus fog foil fold folk follow food foot force forest
    forget fork form fort forum forward fossil foster found fox fragile frame free fresh friend
    fringe frog front frost frozen fruit fuel fun funny furnace fury future gadget gain galaxy
    gallery game gap garage garden garlic garment gas gate gather gauge gaze gear gem general
    genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe give glad glance
    glass glide glimpse globe gloom glory glove glow glue goat goddess gold golf gondola gong
    good goose gorilla gospel gossip govern gown grab grace grade grain grand grant grape grass
    gravity gray great green greet grid grief grit grocery group grove grow grunt guard guess
    guide guitar gulf gum gust habit hair half hall hammer hamster hand happy harbor hard harp
    harvest hat hawk hazard head health heart heavy hedge height hello helmet help hen hero
    hidden high hike hill hint hip hire history hobby hockey hold hole holiday hollow home
    honey hood hope horn horse hospital host hotel hour hover hub huge human humble humor
    hundred hungry hunt hurdle hurry husk hybrid ice icon idea identify idle ignite image
    immense impact impose improve impulse inch include income index indoor industry infant
    inform inhale initial inject inland inner innocent input inquiry insect inside inspire
    install intact interest into invest invite iris iron island isolate issue item ivory ivy
    jacket jade jaguar jar jasmine jazz jealous jeans jelly jewel job join joke journey joy
    judge juice jumbo jump jungle junior juniper just kangaroo keen keep kernel ketchup kettle
    key kick kid kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know koala
    lab label labor ladder lady lake lamb lamp language lantern laptop large laser later latin
    laugh laundry lava law lawn layer lazy leader leaf learn leave lecture left leg legal legend
    leisure lemon lend length lens leopard lesson letter level liberty library license life lift
    light like lilac lily limb lime limit link lion liquid list little live lizard llama load
    loan lobster local lock logic lonely long loop lotus loud lounge love loyal lucky luggage
    lumber lunar lunch luxury lyrics machine magic magnet maid mail main major make mammal man
    manage mandate mango mansion manual maple marble march margin marine market marsh mask mass
    master match material math matrix matter maximum maze meadow mean measure meat mechanic
    medal media melody melon member memory menu mercy merge merit merry mesh message metal
    meteor method middle midnight milk million mimic mind minimum minor mint minute miracle
    mirror misty mitten mix mobile model modern modify mom moment monitor monkey monster month
    moon moral more morning mosaic motion motor mountain mouse move movie much muffin mule
    multiply muscle museum mushroom music must mutual myself mystery myth nail name napkin
    narrow nation nature near neck need needle nest net network neutral never news next nice
    night noble noise nomad noodle normal north nose notable note nothing notice novel now
    nuclear number nurse nut oak oasis obey object oblige oboe observe obtain obvious occur
    ocean october odor off offer office often oil okay old olive olympic omit once one onion
    online only open opera opinion oppose option orange orbit orchard order ordinary organ
    orient original ostrich other otter outdoor outer output outside oval oven over own owner
  `);

  const arabic = words(`
    قمر شمس نجم بحر نهر جبل وادي صحراء غابة حديقة زهرة وردة ياسمين نخلة شجرة ورقة غصن ثمرة تمر تين
    رمان زيتون عنب برتقال ليمون تفاح بطيخ موز خوخ مشمش قمح شعير ذرة أرز عسل لبن خبز ملح سكر قهوة
    شاي نعناع زعتر كمون قرفة حصان جمل أسد نمر فهد ذئب ثعلب غزال أرنب سنجاب قنفذ دب فيل زرافة قرد
    صقر نسر حمام يمامة بلبل عصفور هدهد بطة وزة ديك دجاجة سمكة حوت دلفين قرش أخطبوط سلحفاة ضفدع
    نحلة نملة فراشة عنكبوت كتاب قلم دفتر ورق مكتب كرسي طاولة سرير وسادة غطاء ستارة سجادة مرآة ساعة
    مصباح شمعة فانوس مفتاح قفل باب نافذة جدار سقف أرض سلم شرفة بيت قصر خيمة كوخ برج قلعة حصن سور
    جسر طريق شارع ميدان سوق دكان مخبز مطعم مدرسة جامعة مكتبة متحف مسرح ملعب مطار ميناء محطة قطار
    سفينة قارب زورق طائرة سيارة دراجة عربة شراع مرساة بوصلة خريطة كنز لؤلؤ مرجان ياقوت زمرد عقيق
    ذهب فضة نحاس حديد رخام زجاج خشب حرير قطن صوف كتان خيط إبرة مقص مطرقة مسمار منشار فأس دلو حبل
    شبكة سلة صندوق حقيبة محفظة قبعة قميص معطف حذاء جورب قفاز وشاح خاتم سوار عقد قلادة طبلة ناي عود
    كمان قانون مزمار جرس لحن نشيد قصيدة حكاية رواية لوحة ريشة لون أحمر أزرق أخضر أصفر أبيض أسود
    بني رمادي وردي بنفسجي صباح مساء ليل نهار فجر ضحى ظهر عصر غروب شروق ربيع صيف خريف شتاء مطر ثلج
    ندى ضباب سحاب رعد برق ريح نسيم عاصفة موج رمل حجر صخر طين تراب نار دخان رماد ضوء ظل صدى همس

  أمير أميرة فارس نبيل حكيم كاتب رسام نجار حداد خباز طبيب معلم طالب بحار طيار صياد فلاح راع تاجر خياط
  بناء سباك دهان جزار حلاق شاعر عازف مغن ممثل مخرج قاض شرطي جندي حارس بريد قطار مترو حافلة ترام شاحنة
  جرار رافعة مروحية غواصة منطاد صاروخ مركبة مدار كوكب مجرة نيزك شهاب مذنب فلك سديم زحل عطارد زهرة مريخ
  مشتري شمال جنوب شرق غرب قطب ساحل شاطئ خليج مضيق محيط بحيرة شلال ينبوع بئر ترعة سد قناة دلتا واحة
  هضبة سهل تلة كهف مغارة بركان زلزال قارة جزيرة أرخبيل غدير جدول مستنقع مرج روضة بستان حقل مزرعة كرم
  صفصاف سنديان أرز صنوبر سرو لبلاب صبار ريحان لافندر نرجس قرنفل أقحوان بنفسج توليب لوتس عباد سوسن فل
  جوز لوز فستق بندق كاجو صنوبرة مانجو جوافة أناناس كيوي فراولة توت كرز برقوق سفرجل قشطة دوم خروب
  خيار طماطم بصل ثوم جزر فجل لفت بنجر كرنب خس سبانخ ملوخية بامية فاصوليا عدس حمص فول لوبيا بطاطس قرع
  كوسة باذنجان فلفل شطة زنجبيل هيل قرفص يانسون حلبة كركم شمر مرمرية بابونج كركديه سحلب تمرهندي عصير
  شربات حساء شوربة فطير كعك بسكويت حلوى مهلبية بسبوسة كنافة قطايف طعمية كشري محشي فتة ملعقة شوكة سكين
  طبق كوب إبريق قدر مقلاة غلاية فرن موقد ثلاجة غسالة مكنسة ممسحة إسفنجة صابون منشفة فرشاة مشط عطر
  بخور مبخرة مزهرية برواز تمثال نافورة أرجوحة مظلة عصا نظارة عدسة منظار مجهر ميزان مسطرة فرجار ممحاة
  مبراة دباسة غراء شريط ظرف طابع رسالة برقية جريدة مجلة موسوعة معجم أطلس تقويم مفكرة خزانة رف درج
  `);

  const englishDict = words(`
    password admin user login welcome test guest root love hate god devil angel heaven summer winter
    spring autumn coffee music friend family happy money power work home school college university
    student teacher doctor nurse football basketball baseball soccer tennis golf apple banana orange
    cherry lemon monday friday sunday january march april june july august cairo egypt alex giza
    master secret dragon shadow monkey tiger lion eagle hello world computer internet security baby
    correct battery staple horse troubadour troubador sweet honey princess prince king queen star moon sun cool super mega best boy girl man woman
  `);

  const arabicDict = words(`
    مرحبا اهلا السلام سلام كلمه السر المرور محمد احمد محمود مصطفي طارق علي عمر خالد حسن حسين
    ابراهيم يوسف كريم ياسر سامي رامي هاني وليد شريف ايمن اشرف عادل سعيد عبدالله عبدالرحمن اسلام
    اياد زياد مروان معاذ انس مريم فاطمه نور ساره منه هبه دينا ايه اسماء شيماء رنا ندي سلمي ملك
    حبيبي حبيبتي قلبي روحي عمري حياتي ماما بابا الله الحمد الحمدلله بسم القاهره مصر الاسكندريه
    الاهلي الزمالك قمر شمس حب امل صبر نجاح ملك اسد صقر
  `);

  // Franco-Arabic (Arabizi) words and names as typed on a Latin keyboard.
  const franco = words(`
    ahmed ahmad mohamed mohammed muhammad mahmoud mostafa moustafa mustafa tarek tariq ali omar amr
    khaled khalid hassan hussein ibrahim youssef yousef karim kareem yasser sami rami hany waleed
    sherif ayman ashraf adel saeed abdallah abdullah abdelrahman islam eslam eyad ziad marwan moaz
    anas mariam maryam fatma fatima nour noor sara sarah menna heba dina aya asmaa shimaa rana nada
    salma malak habibi habibti albi rouhi omri hayati mama baba allah alhamdulillah bismillah masr
    misr cairo alex ahly zamalek amar shams hob amal sabr nagah asad saqr basha kbeer gamed
  `);

  const layouts = {
    qwertyRows: ['`1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./'],
    qwertyCols: ['1qaz', '2wsx', '3edc', '4rfv', '5tgb', '6yhn', '7ujm', '8ik,', '9ol.', '0p;/'],
    arabicRows: ['ضصثقفغعهخحجد', 'شسيبلاتنمكط', 'ئءؤرلاىةوزظ'],
    numpad: ['789', '456', '123', '741', '852', '963', '159', '357'],
    // Arabic (101) layout: what each QWERTY key produces.
    qwertyToArabic: {
      q: 'ض', w: 'ص', e: 'ث', r: 'ق', t: 'ف', y: 'غ', u: 'ع', i: 'ه', o: 'خ', p: 'ح', '[': 'ج', ']': 'د',
      a: 'ش', s: 'س', d: 'ي', f: 'ب', g: 'ل', h: 'ا', j: 'ت', k: 'ن', l: 'م', ';': 'ك', "'": 'ط',
      z: 'ئ', x: 'ء', c: 'ؤ', v: 'ر', b: 'لا', n: 'ى', m: 'ة', ',': 'و', '.': 'ز', '/': 'ظ'
    }
  };

  const data = { common, english, arabic, englishDict, arabicDict, franco, layouts };
  root.data = data;
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
})(typeof window !== 'undefined' ? (window.S = window.S || {}) : {});
