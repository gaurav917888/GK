from pathlib import Path
import re, json, hashlib

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / 'source' / 'Champions Reasoning Rank File 2026 Master Question And Solution Bank.txt'
OUT = ROOT / 'assets' / 'question-bank.js'
text = SOURCE.read_text(encoding='utf-8', errors='replace')
mods = list(re.finditer(r'^MODULE ((?:PRE|MAINS)-\d+): (.+)$', text, re.M))

TRIG = re.compile(
    r'^\s*(?:Directions\b|Study the following\b|Read the following\b|In the following\b|Given below\b|Following information\b|Information given\b|Read the given\b|For questions\b|Answer the following\b|In each of the following\b|In the question below\b|A statement is given\b|In these questions\b|Study the arrangement\b|Consider the following\b|The following information\b|Use the information\b|The following questions\b|Read carefully\b|Based on the following\b|On the basis of the following\b)', re.I | re.M)
QSTART = re.compile(r'^\s*(\d{1,2})[.,]\s+', re.M)
OPT = re.compile(r'\(([a-eA-E])\)\s*')
ANSWER = re.compile(r'(?<!\w)(\d{1,2})\.\s*\(?([a-eA-E])\)?(?=\s|$)')
ANS_LINE = re.compile(r'^\s*(\d{1,2})\.\s*\(?([a-eA-E])\)?(?=\s|$)', re.M)
SOL_GROUP = re.compile(r'(?:^|\n)\s*Solution\s*\(?\s*(\d{1,2})\s*[-–]\s*(\d{1,2})\s*\)?\s*:?\s*', re.I)
LETTERS = 'ABCDE'

def clean(s):
    s = s.replace('\ufeff','').replace('\u200b','').replace('\xa0',' ')
    s = re.sub(r'\[PAGE\s+\d+\]', ' ', s, flags=re.I)
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\s*\n\s*', ' ', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s

def cut_opt_tail(s):
    # Remove the next direction/page context that sometimes follows option (e) in OCR text.
    s = re.split(r'\n\s*(?:\[PAGE\s+\d+\]|Directions\b|Study the following\b|Read the following\b|In the following\b|Given below\b|Following information\b|---\s*SOLUTIONS)', s, maxsplit=1, flags=re.I)[0]
    return s

def field(block, key):
    m = re.search(r'^\s*'+re.escape(key)+r'\s*:\s*(.+?)\s*$', block, re.M|re.I)
    return clean(m.group(1)) if m else ''

def mcq(mid, ix, qtext, options, ans, explanation, group=''):
    return {
        'id': f'X-{mid}-{ix}', 'm': mid, 'n': ix, 'k': 'extra', 'g': -1,
        'q': qtext, 'o': options, 'a': LETTERS[ans], 'e': explanation,
        'sg': -1, 'tag': group or 'Original practice'
    }

def opts_answer(correct, distractors):
    # Place the correct answer at a deterministic-but-varied position, and return option texts + answer index.
    idx = (len(correct) + len(distractors)) % 5
    vals = list(distractors[:])
    vals.insert(idx, correct)
    # Ensure five choices.
    fillers = ['None of these', 'Cannot be determined', 'Both I and II', 'Only II follows', 'All of these']
    while len(vals) < 5:
        f = next((v for v in fillers if v not in vals and v != correct), f'Option {len(vals)+1}')
        vals.append(f)
    vals = vals[:5]
    # Correct should exist once; return its actual position.
    return vals, vals.index(correct)

def mk_templates(m, mod_index, variant):
    mid = m['id']; idx = mod_index; v = variant
    title = (m.get('type','') + ' ' + m.get('title','') + ' ' + m.get('category','')).lower()
    specific_title = (m.get('type','') + ' ' + m.get('title','')).lower()
    # Classify into reusable reasoning families, ordered from specific to general.
    if ('alphanumeric' in title or 'letter / digit' in specific_title or 'letter / digit' in title) and 'word series' not in specific_title and 'numeric series' not in specific_title and '3-digit' not in specific_title:
        if v == 0:
            start = (idx % 5)
            seqletters = [chr(ord('A')+start+i*2) for i in range(4)]
            next_letter = chr(ord('A')+start+8)
            nums = [2+2*i for i in range(4)]
            q = f'Complete the alternating sequence: {seqletters[0]} {nums[0]} {seqletters[1]} {nums[1]} {seqletters[2]} {nums[2]} {seqletters[3]} {nums[3]} ?'
            distract = [chr(ord(next_letter)+k) for k in [-2,-1,1,2] if 'A' <= chr(ord(next_letter)+k) <= 'Z']
            distract = (distract + ['H','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'])
            vals, ai = opts_answer(next_letter, list(dict.fromkeys(distract))[:4])
            exp = f'The letters advance by two places each time: {seqletters[0]} → {seqletters[1]} → {seqletters[2]} → {seqletters[3]}. The digit entries rise by 2. Continuing the letter pattern gives {next_letter}.'
            return mcq(mid, v+1, q, vals, ai, exp, 'Series')
        seq = ['B', '#', 'E', '@', 'H', '$', 'K', '%', 'N']
        q = f'In the arrangement {" ".join(seq)}, how many symbols are immediately preceded and followed by letters?'
        correct='4'; vals,ai=opts_answer(correct,['2','3','5','6'])
        exp='Check only symbols with a letter on both sides. The symbols #, @, $, and % each sit between two letters, so the count is 4.'
        return mcq(mid,v+1,q,vals,ai,exp,'Alphanumeric positions')

    if ('numeric series' in specific_title or '3-digit' in specific_title or 'number series' in specific_title or ('numeric' in specific_title and 'alphanumeric' not in specific_title)) and 'word series' not in specific_title:
        if v == 0:
            k = idx % 7 + 1
            seq = [k, k+2, k+6, k+12, k+20]
            correct = k+30
            vals, ai = opts_answer(str(correct), [str(correct-4),str(correct-2),str(correct+2),str(correct+4)])
            q = f'Find the next number: {", ".join(map(str,seq))}, ?'
            exp=f'The differences are +2, +4, +6 and +8. The next difference is +10, so {seq[-1]} + 10 = {correct}.'
            return mcq(mid,v+1,q,vals,ai,exp,'Number series')
        nums = [[482,365,741,596],[274,638,519,487],[653,428,791,586],[316,845,472,698]][idx%4]
        sums=[sum(map(int,str(x))) for x in nums]; correct=nums[sums.index(max(sums))]
        vals,ai=opts_answer(str(correct),[str(x) for x in nums if x!=correct][:3]+[str(min(nums))])
        # Deduplicate/complete options after accidental overlap.
        vals=list(dict.fromkeys(vals))
        while len(vals)<5: vals.append(str(100+idx+len(vals)))
        vals=vals[:5]; ai=vals.index(str(correct))
        exp='Add the three digits of each number and compare the totals. The number with the greatest digit sum is '+str(correct)+f' (digit sum {max(sums)}).'
        return mcq(mid,v+1,'Which number has the greatest sum of its digits: '+', '.join(map(str,nums))+'?',vals,ai,exp,'Three-digit numbers')

    if 'word series' in title or '3-letter word' in title:
        if v == 0:
            q='Complete the letter-group series: ACE, BDF, CEG, ?'
            vals=['DFH','DFG','DEH','EFG','CEH']; ai=0
            exp='In each position, every letter advances by one: A→B→C→D, C→D→E→F, and E→F→G→H. Therefore the next group is DFH.'
            return mcq(mid,v+1,q,vals,ai,exp,'Word series')
        q='If each letter is replaced by the next letter of the alphabet, how is BANK coded?'
        vals=['CBOL','ABMJ','CBNK','DBOL','CANK']; ai=0
        exp='Move each letter forward by one place: B→C, A→B, N→O, K→L. The code is CBOL.'
        return mcq(mid,v+1,q,vals,ai,exp,'Letter transformation')

    if 'inequality' in title:
        if v == 0:
            q='Statements: P > Q ≥ R = S < T. Conclusions: I. P > S  II. T > R. Which conclusion(s) follow?'
            vals=['Only I follows','Only II follows','Both I and II follow','Neither I nor II follows','Either I or II follows']; ai=2
            exp='From P > Q ≥ R = S, P must be greater than S, so conclusion I follows. Since S < T and R = S, T is also greater than R; conclusion II follows. Hence both follow.'
            return mcq(mid,v+1,q,vals,ai,exp,'Inequality chain')
        q='Statements: A ≤ B < C = D ≥ E. Conclusions: I. D > B  II. A > E. Which conclusion(s) follow?'
        vals=['Only I follows','Only II follows','Both I and II follow','Neither I nor II follows','Either I or II follows']; ai=0
        exp='Because B < C and C = D, D > B is definitely true. The relationship between A and E is not fixed by the chain, so conclusion II does not follow. Answer: only I.'
        return mcq(mid,v+1,q,vals,ai,exp,'Inequality chain')

    if 'blood relations & direction distance' in title:
        if v == 0:
            q='A is the brother of B. B is the daughter of C. C is married to D. How is A related to D?'
            vals=['Brother','Son','Father','Nephew','Uncle']; ai=1
            exp='B is a child of C. A is B’s brother, so A is also C’s child and is male. D is married to C, therefore A is D’s son.'
            return mcq(mid,v+1,q,vals,ai,exp,'Blood relations')
        q='A person walks 4 km east and then 3 km north. What is the shortest distance from the starting point?'
        vals=['5 km','7 km','1 km','4 km','3 km']; ai=0
        exp='The movements form perpendicular sides of a right triangle. The straight-line distance is √(4² + 3²) = √25 = 5 km.'
        return mcq(mid,v+1,q,vals,ai,exp,'Direction and distance')

    if 'blood relation' in title or 'blood relations' in title:
        a,b,c,d = [('M','N','P','Q'),('R','S','T','U'),('A','B','C','D'),('J','K','L','M')][idx%4]
        if v == 0:
            q=f'{a} is the brother of {b}. {b} is the daughter of {c}. {c} is married to {d}. How is {a} related to {d}?'
            vals=['Brother','Son','Father','Nephew','Uncle']; ai=1
            exp=f'{b} is a child of {c}. Since {a} is {b}\'s brother, {a} is also a child of {c}; {a} is male because the statement says brother. {d} is married to {c}, so {a} is {d}\'s son.'
            return mcq(mid,v+1,q,vals,ai,exp,'Family tree')
        q=f'{a} is the mother of {b}. {b} is the brother of {c}. {c} is the father of {d}. How is {a} related to {d}?'
        vals=['Maternal grandmother','Paternal grandmother','Aunt','Mother','Sister']; ai=1
        exp=f'{b} and {c} are siblings, so {c} is also a child of {a}. {c} is the father of {d}; therefore {a} is {d}\'s paternal grandmother.'
        return mcq(mid,v+1,q,vals,ai,exp,'Family tree')

    if 'syllogism' in title:
        if v == 0:
            q='Statements: All artists are creative. All creative people are observant. Conclusions: I. All artists are observant. II. All observant people are artists. Which follows?'
            vals=['Only I follows','Only II follows','Both I and II follow','Neither I nor II follows','Either I or II follows']; ai=0
            exp='All artists are inside the creative group, and all creative people are inside the observant group. So every artist is observant (I). The reverse statement is not guaranteed: observant people may include non-artists (II does not follow).'
            return mcq(mid,v+1,q,vals,ai,exp,'Syllogism')
        q='Statements: Some books are novels. All novels are fictional. Conclusions: I. Some books are fictional. II. All books are fictional. Which follows?'
        vals=['Only I follows','Only II follows','Both I and II follow','Neither I nor II follows','Either I or II follows']; ai=0
        exp='The books that are novels must be fictional, so at least some books are fictional. Nothing says every book is a novel, so conclusion II is not established. Only I follows.'
        return mcq(mid,v+1,q,vals,ai,exp,'Syllogism')

    if 'coding' in title:
        if v == 0:
            q='In a code, every letter is replaced by the next letter of the alphabet. How is TRAIN written in that code?'
            vals=['USBJO','UQBJM','TSBJO','USBIN','VSBJO']; ai=0
            exp='Shift each letter forward by one: T→U, R→S, A→B, I→J, N→O. Thus TRAIN becomes USBJO.'
            return mcq(mid,v+1,q,vals,ai,exp,'Coding-decoding')
        q='In a certain code, CAT is written as 3-1-20 using each letter’s alphabet position. How is DOG written?'
        vals=['4-15-7','4-14-7','5-15-7','4-15-6','3-15-7']; ai=0
        exp='Use alphabet positions: D=4, O=15 and G=7. Therefore DOG is coded as 4-15-7.'
        return mcq(mid,v+1,q,vals,ai,exp,'Letter-position code')

    if 'direction distance' in title or 'direction-distance' in title:
        if v == 0:
            q='A person walks 4 km east and then 3 km north. What is the shortest distance from the starting point?'
            vals=['5 km','7 km','1 km','4 km','3 km']; ai=0
            exp='The two movements form perpendicular sides of a right triangle. Distance = √(4² + 3²) = √25 = 5 km.'
            return mcq(mid,v+1,q,vals,ai,exp,'Direction and distance')
        q='A person faces north, turns right, walks 6 m, then turns right again. Which direction is the person facing now?'
        vals=['North','South','East','West','North-east']; ai=1
        exp='Starting north, the first right turn faces east. Turning right from east faces south.'
        return mcq(mid,v+1,q,vals,ai,exp,'Direction sense')

    if 'data sufficiency' in title or 'sufficiency' in title:
        if v == 0:
            q='Question: What is the value of x? I. x + 3 = 8. II. x is an odd integer. Which statement(s) are sufficient?'
            vals=['I alone is sufficient','II alone is sufficient','Both together are required','Either alone is sufficient','Even both together are insufficient']; ai=0
            exp='Statement I gives x = 8 − 3 = 5, so it determines a unique value. Statement II allows many odd integers. Therefore statement I alone is sufficient.'
            return mcq(mid,v+1,q,vals,ai,exp,'Data sufficiency')
        q='Question: What is x + y? I. x = 3. II. y = 4. Which statement(s) are sufficient?'
        vals=['I alone is sufficient','II alone is sufficient','Both together are required','Either alone is sufficient','Even both together are insufficient']; ai=2
        exp='Statement I alone leaves y unknown; statement II alone leaves x unknown. Combining them gives x + y = 3 + 4 = 7, so both together are required.'
        return mcq(mid,v+1,q,vals,ai,exp,'Data sufficiency')

    if 'logical' in title or 'critical reasoning' in title or 'course of action' in title or 'assumption' in title or 'inference' in title or 'cause-effect' in title:
        if v == 0:
            q='After a city expanded its bus routes, traffic congestion decreased. A report concludes that the new routes caused the decrease. Which fact most weakens the conclusion?'
            vals=['A major road was closed to private vehicles during the same period','Bus routes are cheaper than taxis','The buses were painted a new colour','More drivers bought fuel-efficient cars','The city has several parks']; ai=0
            exp='A simultaneous road closure independently explains why fewer private vehicles were on the road. This alternative cause weakens the claim that bus expansion caused the entire decrease.'
            return mcq(mid,v+1,q,vals,ai,exp,'Critical reasoning')
        q='Many candidates struggle in reasoning because they rarely practise timed papers or analyse mistakes. A coaching centre proposes one timed mock each week followed by error analysis. Which assumption best supports the proposal?'
        vals=['Timed practice with review can help candidates identify and correct weaknesses','Every candidate has the same starting score','Reasoning questions never change','Mock tests guarantee selection','Candidates should avoid revising mistakes']; ai=0
        exp='The proposal works only if practice and reviewing errors can reveal weaknesses and help improve them. Option A states that necessary assumption; the other options are irrelevant or too absolute.'
        return mcq(mid,v+1,q,vals,ai,exp,'Assumption')

    if 'seating arrangement' in title or 'seating' in title:
        if v == 0:
            people=[('A','B'),('P','R'),('K','M'),('D','F')][idx%4]
            a,b=people
            q=f'Six people sit in a row facing north. {b} is fifth from the left, and {a} sits two places to the left of {b}. What is {a}’s position from the left?'
            vals=['Second','Third','Fourth','Fifth','First']; ai=1
            exp=f'{b} is in position 5. Moving two places left gives position 5 − 2 = 3, so {a} is third from the left.'
            return mcq(mid,v+1,q,vals,ai,exp,'Linear seating')
        circular_variant = idx % 4
        if circular_variant == 0:
            q='Four people P, Q, R and S sit around a square table facing the centre. P sits opposite R. Q sits immediately clockwise from P. Who sits opposite Q?'
            vals=['P','R','S','Q','Cannot be determined']; ai=2
            exp='Place P at one corner and R at the opposite corner. Q occupies the next corner clockwise from P; the remaining corner is S and is opposite Q.'
        elif circular_variant == 1:
            q='Six people A, B, C, D, E and F sit around a circular table facing the centre in clockwise order A, B, C, D, E, F. Who sits opposite B?'
            vals=['C','D','E','F','A']; ai=2
            exp='With six people, the opposite seat is three positions away. From B, count clockwise: C (1), D (2), E (3). Therefore E sits opposite B.'
        elif circular_variant == 2:
            q='Eight people P, Q, R, S, T, U, V and W sit around a circular table facing the centre in clockwise order P, Q, R, S, T, U, V, W. Who is third clockwise from Q?'
            vals=['P','R','S','T','U']; ai=3
            exp='Starting at Q, count clockwise: R is first, S is second and T is third. Therefore T is the answer.'
        else:
            q='Six people L, M, N, O, P and Q sit around a circular table facing the centre in clockwise order L, M, N, O, P, Q. Who sits opposite M?'
            vals=['N','O','P','Q','L']; ai=2
            exp='In a six-person circle, the person opposite is three positions away. From M, count clockwise: N (1), O (2), P (3). Therefore P sits opposite M.'
        return mcq(mid,v+1,q,vals,ai,exp,'Circular seating')

    if 'puzzle' in title or 'floor' in title or 'box' in title or 'selection' in title or 'classification' in title or 'ranking' in title or 'vacant' in title or 'month' in title or 'day based' in title or 'year' in title:
        if 'floor' in title or 'flat' in title:
            if v == 0:
                q='Four people live on floors 1–4 (1 is the lowest). M lives on floor 4. N lives immediately below M. O lives below N, and P lives immediately below O. On which floor does O live?'
                vals=['Floor 1','Floor 2','Floor 3','Floor 4','Cannot be determined']; ai=1
                exp='M is on floor 4, so N is on floor 3. O and P must occupy the two lower floors, with P immediately below O. Thus O is on floor 2 and P on floor 1.'
                return mcq(mid,v+1,q,vals,ai,exp,'Floor puzzle')
            q='Four people live on floors 1–4, with floor 1 lowest. M is on floor 4, N immediately below M, O immediately below N, and P below O. Which floor does P occupy?'
            vals=['Floor 1','Floor 2','Floor 3','Floor 4','Cannot be determined']; ai=0
            exp='M, N and O occupy floors 4, 3 and 2 respectively. The only floor below O is floor 1, so P is on floor 1.'
            return mcq(mid,v+1,q,vals,ai,exp,'Floor puzzle')
        if 'box' in title:
            if v==0:
                q='Four boxes P, Q, R and S are stacked vertically. S is above P, P is above Q, and Q is above R. Which box is at the bottom?'
                vals=['P','Q','R','S','Cannot be determined']; ai=2
                exp='The order from top to bottom is S, P, Q, R. Hence R is at the bottom.'
                return mcq(mid,v+1,q,vals,ai,exp,'Box puzzle')
            q='Four boxes A, B, C and D are stacked. C is immediately below A; B is below C; D is above A. Which box is immediately above C?'
            vals=['A','B','C','D','Cannot be determined']; ai=0
            exp='A is immediately above C by the first condition. D is somewhere above A, but that does not change the immediate A–C relationship. Answer: A.'
            return mcq(mid,v+1,q,vals,ai,exp,'Box puzzle')
        if 'month' in title or 'year' in title or 'date' in title:
            start_month=['January','February','March','April','May','June','July','August'][idx%8]
            months=['January','February','March','April','May','June','July','August','September','October','November','December']
            p=months.index(start_month); second=months[(p+1)%12]; third=months[(p+2)%12]; fourth=months[(p+3)%12]
            if v == 0:
                q=f'Four events A, B, C and D occur in consecutive months. A is in {start_month}; C is immediately after A; D is in {fourth}. In which month is B?'
                correct=third
                vals,ai=opts_answer(correct,[months[(p+4)%12],months[(p+5)%12],months[p],second])
                exp=f'A occurs in {start_month}. C is immediately after A, so C is in {second}. D is three months after A, in {fourth}; therefore B occupies the remaining month between C and D: {third}.'
                return mcq(mid,v+1,q,vals,ai,exp,'Month arrangement')
            base=2020+(idx%4)
            q=f'Four reports W, X, Y and Z are published in consecutive years {base}–{base+3}. W is published in {base}, Z is immediately after W, and X is published in {base+3}. In which year is Y published?'
            correct=str(base+2)
            vals,ai=opts_answer(correct,[str(base),str(base+1),str(base+3),str(base+4)])
            exp=f'W is in {base}; Z immediately after W is in {base+1}; X is in {base+3}. The remaining year for Y is {base+2}.'
            return mcq(mid,v+1,q,vals,ai,exp,'Year arrangement')
        if 'day' in title:
            if v == 0:
                q='Four candidates P, Q, R and S are interviewed Monday–Thursday, one each day. P is interviewed on Monday, R on Tuesday, and S on Thursday. On which day is Q interviewed?'
                vals=['Monday','Tuesday','Wednesday','Thursday','Friday']; ai=2
                exp='Monday is occupied by P, Tuesday by R, and Thursday by S. The only remaining slot from Monday to Thursday is Wednesday, so Q is interviewed on Wednesday.'
                return mcq(mid,v+1,q,vals,ai,exp,'Day puzzle')
            q='Five tasks are assigned from Monday to Friday, one per day. J is assigned on Monday, H is immediately after J, and K is on Friday. On which day is H assigned?'
            vals=['Monday','Tuesday','Wednesday','Thursday','Friday']; ai=1
            exp='J is on Monday. H is immediately after J, so H is assigned on Tuesday. K being on Friday does not change that placement.'
            return mcq(mid,v+1,q,vals,ai,exp,'Day puzzle')
        if 'ranking' in title or 'order ranking' in title or 'comparison' in title:
            rank=5+(idx%4); right=8+(idx%5); total=rank+right-1
            if v == 0:
                q=f'In a row, K is {rank}th from the left and {right}th from the right. How many people are in the row?'
                vals,ai=opts_answer(str(total),[str(total-2),str(total-1),str(total+1),str(total+2)])
                exp=f'Total people = rank from left + rank from right − 1, because K is counted from both ends. Thus {rank} + {right} − 1 = {total}.'
                return mcq(mid,v+1,q,vals,ai,exp,'Order and ranking')
            total2=14+(idx%5); left=4+(idx%4); ans=total2-left+1
            q=f'In a line of {total2} people, R is {left}th from the left. What is R’s position from the right?'
            vals,ai=opts_answer(str(ans),[str(ans-2),str(ans-1),str(ans+1),str(ans+2)])
            exp=f'Position from right = total − position from left + 1 = {total2} − {left} + 1 = {ans}.'
            return mcq(mid,v+1,q,vals,ai,exp,'Order and ranking')
        if 'selection' in title or 'classification' in title:
            if v==0:
                q='A team is formed under these rules: A must be selected. If B is selected, C must also be selected. If B is selected, which people must be included?'
                vals=['A only','B','C','D','Both A and C']; ai=4
                exp='A is mandatory under the first rule. Selecting B also forces C under the second rule. Therefore both A and C must be included.'
                return mcq(mid,v+1,q,vals,ai,exp,'Selection logic')
            q='A group has exactly three members chosen from A, B, C and D. A must be in the group, and A and B cannot both be selected. Which group is valid?'
            vals=['A, B, C','A, C, D','B, C, D','A, B, D','B, C only']; ai=1
            exp='A must be present, so any option without A is eliminated. A and B cannot be together, which eliminates A, B, C and A, B, D. A, C, D is the only remaining three-member group that meets both rules.'
            return mcq(mid,v+1,q,vals,ai,exp,'Selection logic')
        if 'vacant' in title:
            if v == 0:
                q='Five seats are numbered 1 to 5 from left to right. A sits in seat 1, B in seat 2, C in seat 4 and D in seat 5. Which seat is vacant?'
                vals=['Seat 1','Seat 2','Seat 3','Seat 4','Seat 5']; ai=2
                exp='Seats 1, 2, 4 and 5 are occupied by A, B, C and D respectively. The remaining seat is seat 3.'
                return mcq(mid,v+1,q,vals,ai,exp,'Vacant seat')
            q='Six desks are numbered 1–6. A sits at 1, B at 2, C at 4, D at 5, and E at 6. Which desk is vacant?'
            vals=['Desk 1','Desk 2','Desk 3','Desk 4','Desk 5']; ai=2
            exp='The occupied desks are 1, 2, 4, 5 and 6. Desk 3 is the only unoccupied desk.'
            return mcq(mid,v+1,q,vals,ai,exp,'Vacant seat')
        if 'uncertain' in title:
            if v == 0:
                q='A row has seven seats. B sits in seat 5, and A is immediately to the left of B. Which seat does A occupy?'
                vals=['Seat 2','Seat 3','Seat 4','Seat 5','Seat 6']; ai=2
                exp='Seat 5 is occupied by B. Immediately left means one seat earlier, so A sits in seat 4.'
                return mcq(mid,v+1,q,vals,ai,exp,'Arrangement constraints')
            q='Seven people stand in a row. Q is third from the left and R stands two places to the right of Q. What is R’s position from the left?'
            vals=['Fourth','Fifth','Sixth','Second','Seventh']; ai=1
            exp='Q is in position 3. Moving two positions to the right gives 3 + 2 = position 5, so R is fifth from the left.'
            return mcq(mid,v+1,q,vals,ai,exp,'Arrangement constraints')
        # General ordering puzzle fallback.
        if v == 0:
            q='Four tasks A, B, C and D are performed one at a time. A is before B, C is immediately after A, and D is last. Which pair must be consecutive?'
            vals=['A and B','A and C','B and D','C and D','B and C']; ai=1
            exp='The condition says C is immediately after A, so A and C are consecutive in that order. The other conditions do not force any of the other listed pairs to be consecutive.'
            return mcq(mid,v+1,q,vals,ai,exp,'Ordering puzzle')
        q='Four reports J, K, L and M are completed in order. J is before K, M is immediately after J, and L is last. Which pair is definitely adjacent?'
        vals=['J and K','J and M','K and L','M and L','K and M']; ai=1
        exp='M is immediately after J by the stated condition, so J and M must be adjacent. No other listed pair is guaranteed to be adjacent.'
        return mcq(mid,v+1,q,vals,ai,exp,'Ordering puzzle')

    # Mixed mock sets and less-specific module headings cycle through distinct foundational types.
    cycle = ['numeric','inequality','syllogism','blood relations','coding','direction']
    family = cycle[(idx+v)%len(cycle)]
    proxy = dict(m)
    proxy['category'] = family
    proxy['type'] = family
    return mk_templates(proxy, idx, v)

modules=[]; contexts=[]; context_ids={}; solgroups=[]; questions=[]
for mi, mref in enumerate(mods):
    next_start = mods[mi+1].start() if mi+1 < len(mods) else len(text)
    block = text[mref.end():next_start]
    split = block.split('--- SOLUTIONS',1)
    qpart = split[0]
    sol = split[1] if len(split)>1 else ''
    mid = mref.group(1)
    title = clean(mref.group(2))
    stage = 'Prelims' if mid.startswith('PRE-') else 'Mains'
    category = field(block, 'TOPIC CATEGORY') or 'Reasoning'
    qtype = field(block, 'QUESTION TYPE') or title
    source_url = field(block,'SOURCE PDF URL')
    modules.append({'id':mid,'stage':stage,'category':category,'title':qtype,'moduleTitle':title,'url':source_url})

    qmatches = list(QSTART.finditer(qpart))
    trig_matches = list(TRIG.finditer(qpart))
    # Extract shared worked-solution blocks such as Solution (1-5), and reference them by ID.
    group_matches = list(SOL_GROUP.finditer(sol))
    local_group_ids=[]
    for gi, gm in enumerate(group_matches):
        gs = gm.end()
        ge = group_matches[gi+1].start() if gi+1<len(group_matches) else len(sol)
        gtxt = clean(sol[gs:ge])[:1300]
        lo, hi = int(gm.group(1)), int(gm.group(2))
        if gtxt:
            gid = len(solgroups)
            solgroups.append({'m':mid,'lo':lo,'hi':hi,'text':gtxt})
            local_group_ids.append(gid)

    # Answer key: preserve the first explicitly keyed answer for each question number.
    answer_map={}
    for am in ANSWER.finditer(sol):
        answer_map.setdefault(int(am.group(1)), am.group(2).upper())
    # Candidate individual explanation blocks, when the source gives one per question.
    # Only single-answer header lines are explanation boundaries; compact answer-key rows
    # such as '1. (b) 2. (e) 3. (c)' are not worked explanations.
    ansmarks=[]
    for line_match in re.finditer(r'(?m)^.*$', sol):
        line = line_match.group(0)
        if not line.strip():
            continue
        line_answers = list(ANSWER.finditer(line))
        if len(line_answers) == 1:
            am = line_answers[0]
            if re.match(r'^\s*\d{1,2}\.\s*\(?[a-eA-E]\)?', line):
                # Store a match-like lightweight record with absolute source offsets.
                ansmarks.append((line_match.start()+am.start(), line_match.start()+am.end(), int(am.group(1)), am.group(2).upper(), line_match.start(), line_match.end()))
    # Keep common directions/series/passages once; questions reference a small context index.
    for qi, qm in enumerate(qmatches):
        raw = qpart[qm.start(): qmatches[qi+1].start() if qi+1<len(qmatches) else len(qpart)]
        marks=list(OPT.finditer(raw))
        if len(marks) < 5:
            continue  # numbered puzzle clues / malformed fragments are not independent MCQs
        marks=marks[:5]
        prompt=clean(raw[:marks[0].start()])
        prompt=re.sub(r'^\d{1,2}\.\s*','',prompt)
        option_values=[]
        for oi, om in enumerate(marks):
            if oi+1 < len(marks):
                val = raw[om.end():marks[oi+1].start()]
            else:
                val = cut_opt_tail(raw[om.end():])
            option_values.append(clean(val))
        n=int(qm.group(1))
        ans=answer_map.get(n)
        if not ans or ans not in LETTERS:
            continue
        # Determine shared directions/context: capture text between a trigger and first following question.
        prevtr=[tr for tr in trig_matches if tr.start()<qm.start()]
        gid=-1
        if prevtr:
            tr=prevtr[-1]
            first_after=next((qq for qq in qmatches if qq.start()>tr.start()),None)
            if first_after:
                ctx_text=clean(qpart[tr.start():first_after.start()])[:3000]
                if ctx_text:
                    ckey=(mid,tr.start())
                    if ckey not in context_ids:
                        context_ids[ckey]=len(contexts)
                        contexts.append(ctx_text)
                    gid=context_ids[ckey]

        # Attach the clearest extracted individual working, else a shared arrangement solution block.
        exp=''
        candidates=[am for am in ansmarks if am[2]==n and am[3]==ans]
        if candidates:
            am=candidates[0]
            later=[x for x in ansmarks if x[0]>am[0]]
            nextpos=later[0][4] if later else min(len(sol),am[1]+1000)
            candidate=clean(sol[am[1]:nextpos])
            # An answer-key-only line has no useful working; don't label it as a detailed explanation.
            if len(candidate) >= 28 and not re.fullmatch(r'(?:\d+\.\s*\([A-Ea-e]\)\s*)+',candidate):
                exp=candidate[:650]
        sg=-1
        if not exp:
            for sgi, gm in enumerate(group_matches):
                if int(gm.group(1)) <= n <= int(gm.group(2)):
                    sg=local_group_ids[sgi]
                    break
        questions.append({'id':f'{mid}-{n}-{qi+1}','m':mid,'n':n,'k':'source','g':gid,'q':prompt,'o':option_values,'a':ans,'e':exp,'sg':sg,'tag':'Source bank'})

# Two original, fully explained practice questions are added to each of the 66 modules.
for i, mod in enumerate(modules):
    for variant in (0,1):
        questions.append(mk_templates(mod, i, variant))

# Strip accidental whitespace/noise and count per module.
counts={m['id']:0 for m in modules}
for q in questions: counts[q['m']]=counts.get(q['m'],0)+1
for m in modules: m['count']=counts[m['id']]

bank={'version':1,'modules':modules,'contexts':contexts,'solutionGroups':solgroups,'questions':questions}
serialized=json.dumps(bank,ensure_ascii=False,separators=(',',':'))
OUT.write_text('window.REASONING_BANK = '+serialized+';\n',encoding='utf-8')
print('Modules:',len(modules))
print('Imported source MCQs:',sum(q['k']=='source' for q in questions))
print('Original extras:',sum(q['k']=='extra' for q in questions))
print('Total questions:',len(questions))
print('Shared contexts:',len(contexts),'characters:',sum(len(x) for x in contexts))
print('Shared solution blocks:',len(solgroups),'characters:',sum(len(x['text']) for x in solgroups))
print('Bank JS size:',OUT.stat().st_size,'bytes; JSON chars:',len(serialized))
print('Questions without individual or shared source solution:',sum(q['k']=='source' and not q['e'] and q['sg']<0 for q in questions))
print('Modules with under 10 questions:',[(m['id'],m['count']) for m in modules if m['count']<10])
