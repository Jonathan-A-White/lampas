// scripts/lxx/complete.ts — the readings a word still waiting is offered beyond the layers' candidates (docs/lxx-derivation.md, 'Readings added to a word still waiting';
// story mw-u2w5klk.287). The Psalms batches (mw-u2w5klk.57, .58) guessed on words that had a right reading nobody offered; each is a reading a rule can add, never one a
// choice depends on: they are added to the pending words only, after the agreement check, marked `beside` as analogy's and Morpheus's readings beside a thin lone candidate
// are (parser.ts Candidate), so no word is settled or unsettled by them and the agreement check and the address rule never read them.
//   1. Morpheus's mapped readings (morpheus.ts), on a word the New Testament does not show, or shows only as a name: the rules' candidates for such a form are a guess at
//      a stem (ταλαίπωρος has no feminine, ἐγκαταλίπῃς no second aorist, διαιρέσεις no accusative), where Morpheus's are a lexicon's analysis of the form itself;
//   2. the vocative of a nominative plural or neuter: it is the same form (ἡμέραι, ἄστρα, σκεῦος), and TAGNT tags an address vocative whatever its ending, so a list of
//      addresses (Ps 148:3 to 148:12) has no nominative to answer with; and the nominative beside a vocative plural or neuter that stands alone (ἀπερίτμητοι, story mw-u2w5klk.417);
//   3. the feminine of a noun the lexicon gives masculine and the Septuagint writes feminine (σχοῖνος, a line).
//   4. and, going the other way, the junk the ending rules' candidates carry (`tidy`): a contraction TBESG lists as a headword (ᾠδός, 'a singer, contracted for ἀοιδός') beside the lemma that is one's own (ᾠδή); a part of speech the shape of a lemma with none cannot be (κατώτατος as a noun); and an adverb, indeclinable, comparative or superlative
//      parsing no ending of the form allows (αἰνετός came with 20 parsings for the 2 it can be). Only the listing: the layers settle on the candidates they had (the shares of the rules'
//      candidates are what PARSER_DOMINANT was measured on), so no word's answer changes.
//   5. the paradigm readings of a verb form the layers' stem guess misses (story mw-u2w5klk.379; `paradigmReadings`): the perfect passive of a verb in -αίρω (ἐξῆρται) and of ἀπωθέω (ἀπῶσμαι), the aorist of a verb in -αίω
//      (ἔκλαυσαν), the indicative beside the imperative (ἀνταποδίδοτε), the future middle of a present passive (ἀποδώσομαι, ἐπιβλέψομαι), the first person beside the third plural (ἀνέσχον), the feminine genitive
//      plural of an adjective (πονηρῶν), the third plural beside a dative plural participle (κατοικοῦσιν) and the infinitive of a verb in -άω (ζῆν), each only for a verb TBESG has and only beside the candidates.
//      Story mw-u2w5klk.414 added: the future passive from the aorist passive's stem (ἀποστραφήσομαι V-2FPI, διαρπαγήσονται, λυθήσομαι V-FPI), the future in -ξ-/-ψ- of a verb TBESG has (ἐπανήξει), the dative plural
//      of the third declension (σαρξί, ἀνελεήμοσιν, ποιμέσιν), the second aorist imperative (ἐκλιπέτωσαν, φύγετε) and the aorist middle imperative beside the aorist infinitive (ἐγκλοιῶσαι).
//   6. the personal pronoun beside TAGNT's possessive (story mw-u2w5klk.391; `PERSONAL_PRONOUNS`): TAGNT tags ἐμοῦ and μου S-1SGSN (ἐγώ) in all its 114 words, so the layers offer no P-1GS, and
//      the Septuagint's ἐμοῦ, μου, σου are the personal pronoun as often (the choices guessed P-1GS 85 times). Story mw-u2w5klk.393: `ἐγώ S-1SGSN` is then listed as `ἐγώ P-1GS`
//      with its count (`personal`), for the lemma ἐγώ with a possessive tag is no reading (the possessive is ἐμός); a shipped choice that names the old code still settles its word and ships the pronoun's code (choices.ts, story mw-u2w5klk.349.211).
//   7. the shape readings (story mw-u2w5klk.380; `shapeReadings`, `fromTheForm`): the neuter plural nominative beside an accusative alone (ἰσχυρά, κατακεκαλυμμένα), the cases an indeclinable noun lacks (μάννα; its plural's, μεχωνώθ N-DPF; χερουβίμ in both numbers, story mw-u2w5klk.705),
//      a neuter in -ον that TBESG heads with -ος (κεφάλαιον, listed under the lemma κεφάλαιος), the feminine of a two-ending adjective (ἀκάθαρτος), a name's capital (Θαρσείς, not θαρσέω) and nominative (Μαχμάς),
//      and, for a word with no candidate, the reading under the spelling the Septuagint prefers (ἐνκαταλείψω for ἐγκαταλείψω), a name from its form, and the paradigm's perfect participle (κατακεκαλυμμένα),
//      second aorist subjunctive (φύγῃ), aorist passive indicative beside the subjunctive (παροξύνθη) and first aorist middle imperative (ἐπιμαρτύρασθε). All beside the candidates, as the rest.
//   8. the cases a name, an adjective and a letter numeral lacked (story mw-u2w5klk.448): a name's oblique cases (`formNameReadings`, parser.ts: Ἀβειγαίας, Ἰαβείς, Μειχαία; and, story mw-u2w5klk.461, a Greek name's accusative, genitive and dative: Μωσῇ, Φερεζαῖον, Σεδεκίαν, Ἀζαρίου), a name that opens a clause with a Hebrew ending (`CompleteContext.opening`: Ἰωναθάν),
//      the cases of an adjective in -ύς (πραείᾳ) and the neuter plural of an -ος adjective's feminine (ἀριστερά; both in `shapeReadings`), and a letter with a tick as its number (`numeralReadings`: β᾽, η᾽, ι᾽). All beside.
//   9. a wrong or made-up lemma, or only wrong candidates, instead of the right one (story mw-u2w5klk.449, a fold of .395, .411, .446, .453, .456, .464 and .443): `madeUp` is the one judge of a reading's lemma
//      (a prefixed compound Morpheus writes with a hyphen, a form it gives as a lemma, a stem's other ending, TAGNT's φαγεῖν for ἐσθίω, a common word under a name): the reading is `hidden`, still a candidate for a choice an
//      earlier session wrote, not printed in the listing (pending.ts); the readings the form really has are added beside by `paradigmReadings` (an augmented compound, an aorist subjunctive, ὅδε, a third-declension genitive plural) and,
//      in `completeReadings`, a noun in the article's gender and a name's own spelling beside the New Testament's other person.
//      Story mw-u2w5klk.478: a hyphenated lemma is joined to the one verb of the same prefix and stem TBESG has in another class or voice (`joinedCompound`: ἀπό-καθιστάω is ἀποκαθίστημι), and the second aorist
//      participle and the imperative -ές of `SECOND_AORIST_STEMS`' verbs (ἐπισχών, ἐπιλαβόμενος, ἐπίσχες) are paradigm readings 11b and 16b.
//      Story mw-u2w5klk.439: the aorist and future passive of λαμβάνω in the Septuagint's λημφθ- (ἐλήμφθη, λημφθῆναι, συλλημφθήσεται) are paradigm reading 24, and a form in -οσαν lists its second aorist reading (εἴποσαν: εἶπον) before the rules' made-up verb (ἐπόζω).
//      Story mw-u2w5klk.498: the verbs II of `paradigmReadings`: a future passive of a verb whose present has another stem (`IRREGULAR_STEMS`: ὀφθήσεται, ληφθήσεται, ἐπιτεθήσεται, ἐκχυθήσεται) with its compound's prefix joined
//      (`compoundBares`: ὑφίστημι, ἐκφέρω, ἐμπίμπλημι) and the deponent's V-FOI beside it (rule 13); the middle future of a deponent, of -τίθημι and -βαίνω (13b); the first aorist infinitive in -σαι and the perfect second person in -σαι
//      (25); the first and second aorist optatives, the Septuagint's Aeolic -σαισαν and -οισαν among them (26).
//      Story mw-u2w5klk.527: the verbs III of `paradigmReadings`: a stem in -η- that is a liquid or nasal verb's (οἰκτειρῆσαι, ἐξαμαρτῆσαι, αἰσθηθήσεται: `etaStemPresents`), a verb in -μαι or -ομαι whose future has -ησ- (ἐνκαθήσονται, οἰχήσεται),
//      λανθάνω's λήσεται and the future perfect κεκλήσεται (13b); the perfect second person of a lengthened stem (ᾔτησαι, 25b) and of a dental (κεκόμισαι); and the aorist passive participle, feminine (ἀφορισθεῖσαι, 25c).
//      Story mw-u2w5klk.539: the third plural in -οσαν of a verb whose stem is no New Testament form (παρενεβάλοσαν, ἐχέδοσαν, ἐπεδράμοσαν, κατέσθοσαν, ὑπερίπτοσαν) is paradigm reading 11c, one table (`OSAN_VERBS`) and one function (`osanReadings`).
//      Story mw-u2w5klk.775: the verbs IV of `paradigmReadings`: the middle and passive participle of the present, first aorist, future and second aorist (ὀλοφυρομένων, ῥυσάμενον, κοινολογησόμενον, μεταθέμενον: 10b, `middleParticipleLemmas`), a third plural in -ουσι as the dative plural participle (7b),
//      the future of ἐμπίπτω as a deponent's too (9b), a verb spelled without its ν before a dental (συνατήσεται: 27), the perfect participle with the nasal unassimilated or ι for ει (ἐνκαταλελιμμένον), a noun in -ιεύς spelled -εεύς (ἁλεεῖς, `gapReadings`), and the verbs TBESG lacks (`LEXICON_LACKS`); story mw-u2w5klk.937: the second aorist passive subjunctive of a liquid verb in the plural (ἀπομανῶσιν, ἐπιχαρῶσίν: 19b); story mw-u2w5klk.902: the contracted future of χαίρω as the second future passive (χαροῦνται: 13a).
//      Story mw-u2w5klk.946: the verbs V of `paradigmReadings`: the perfect participle whose augment stands inside its prefix (παρηλλαγμένον, διεγνωσμένον, ηὐλογημένον, κατηραμένον: 10c, `deaugmentedStems`), the second aorist subjunctive of τίθημι, ἵστημι, γινώσκω and the aorist
//      passive subjunctive in -ῶσιν of a stem the rules cannot guess (θῶσιν, ὑποστῶσιν, καταγνῶσιν, κατασφαγῶσιν: 11d, 19c), the contracted future of a liquid verb and of φαίνω (φανοῦνται V-FDI: 13c), the λημψ- future (ἐπιλήμψονται: 24b), the second aorist imperative of φέρω and the middle
//      infinitive of δίδωμι (ἐνέγκετε, ἀποδόσθαι: 16c, 16d), a compound's augmentless aorist (ἐξαποστείλατε: 6c) and Morpheus's variant verbs (καταλιμπάνω for καταλείπω: `variantReadings`).
//      Story mw-u2w5klk.963: the perfect passive participle of the verbs the New Testament lacks or spells otherwise (rules 10 and 10c, `perfectParticipleLemmas`): the stem of a verb in -αίνω, -είνω and -ύνω (καθυφασμένων, ἀπεκταμμένων, προσεσημαμμένων, μεμακρυμμένου), ῥώννυμι (ἐρρωμένων), a verb in -κνυμι with ι
//      for ει (ἀποδεδιγμένων), φέρω's ἐνηνεγ- (διενηνεγμένων), βδ- without a reduplication (ἐβδελυγμένων) and seven more verbs in `LEXICON_LACKS`.
//      Story mw-u2w5klk.957: the second aorist indicative and infinitive and the second perfect of a compound of λείπω, λαμβάνω and the other `SECOND_AORIST_STEMS` verbs (ἐγκατέλιπον, ἐγκαταλιπεῖν, ἐγκαταλέλοιπα: rule 30, `secondStemReadings`), and the
//      verb readings of a form with the nasal not assimilated (ἐνκατελίπομεν, ἐνκαταλίπωμεν for ἐγκ-: rule 31), each only for a word no other rule read.
//  10. the short forms of ἐγώ and σύ in an accent TAGNT has no row for (story mw-u2w5klk.430: 1Sa.22:23#12 μοῦ was P-1NS, P-2NS, P-NSM and μής): the pronoun's own reading beside them (`SHORT_PRONOUNS`, in `shapeReadings`); it leads the listing, and the lemma the rules made of the form itself (μοῦ) and Morpheus's other lemma (μής) are hidden (story mw-u2w5klk.865: Hos.13:14#24).
//  11. a possessive adjective (σός, ἐμός, ἡμέτερος, ὑμέτερος) in each gender and number its ending has (story mw-u2w5klk.462; now `adjectiveReadings`, rule 16; in `shapeReadings`): TAGNT tags only the ones it shows (σόν S-2SASN), so σὸν masculine (Pro.1:14#3) and σοῖς neuter (Pro.3:22#21) were guesses; beside the candidates, in the person the lemma has.
//  12. the masculine of an adjective's form (story mw-u2w5klk.485; `adjectiveReadings`, in `shapeReadings`): καθαρόν is TAGNT's A-ASN and A-NSN and also the masculine accusative (Job.22:25#9), so an adjective in -ος is offered the masculine
//      and the neuter of the endings -ον, -ου, -ῳ, -ων, -οις, and a comparative in -ων each case, number and gender of its ending (βελτίους A-NPF, Job.42:15#8); and Morpheus's common word is no longer left out (completeReadings) or hidden (`madeUp`) for a name's
//      having its letters (Βλάστος N-GSM and βλαστός N-GSM, Job.30:12#3).
//  13. the nominals' endings (story mw-u2w5klk.499; `nominalEndingReadings`, in `paradigmReadings`): the dative plural of an irregular stem (θυγατράσιν of θυγάτηρ, μυκτῆρσιν, πήχεσιν), the accusative of a noun in -σις and the plural of a comparative in -ων
//      with TBESG's own lemma and the -C parsing (Job.20:10#5 ἥττονες is ἥσσων A-NPM-C); and the neuter plural of τίνα and τινά (`shapeReadings`: Job.23:5#9 lacked I-APN).
//  14. σός where the word has no σός candidate (story mw-u2w5klk.590; `shapeReadings`, after rule 11): σῶν, σὴ, σῆς are no TAGNT row, so rule 11 had nothing to widen and the model's σός was a guess; a lower-case form that is σ- and an ending
//      of the adjective is offered each reading its ending has, but for the short pronouns (σου, σοι, σε). ἐμοί joins `SHORT_PRONOUNS` too: Swete's ἑμοί (Psa.27:1#13) is no TAGNT row.
//  15. the noun forms the layers left out (story mw-u2w5klk.630, a fold of .617, .468, .628, .629, .434): the cases a neuter shares (`nominalTwinReadings`, run last, in `withNominalTwins`: a reading in one of its nominative, accusative and
//      vocative has the other two, a plural vocative its nominative, a participle in -μενον its masculine accusative's neuter and one in -ντα or -οτα the neuter plural; its twins go with the reading they are made of when the
//      junk judge hides one); the dative plural of a noun in -μα TBESG lacks (`maLemmas`), of a stem in -ντ- or -ν- (ἐλέφανσιν, ἄρνασι) and of μάστιξ spelled -γξιν (`dativePluralLemmas`, in `nominalEndingReadings`); the accusative of a
//      noun in -σις whose TBESG row has no part of speech or a wrong one (`nominalGender`) and of one TBESG lacks in -τασιν, -βασιν or -φρασιν; and Μαδιάν written feminine (`SEPTUAGINT_FEMININE`).
//  16. THE adjective widening (story mw-u2w5klk.631, a fold of .619, .489, .469, .490 and .633; `adjectiveReadings`, called from `shapeReadings`, rules 11, 12 and 14 are its cases): a candidate of any adjective (an -ος adjective in the three
//      genders by its stem's -α or -η, an adjective in -ής, -ές, a comparative in -ων with its neuter plural, a possessive S- code, and a degree: σοφώτερα A-NPN-C beside the A-NSF-C a rule read, a superlative's A-NPN-S for ἐλάχιστα) is offered each
//      case, number and gender its form's ending has, the iota subscript deciding the dative (ἀριστερᾷ); ἡμός, ὑμός and σφέτερος (Morpheus's and the third person's) are in the same table; ἐμός, ἡμέτερος, ὑμέτερος and σφέτερος are offered
//      with no candidate of their own, as σός is (rule 14), but for ἐμοῦ, ἐμοί, ἐμέ (the pronoun's); the adverb TBESG heads beside the neuter an adjective is read as (ὕστερον ADV); and a lemma TBESG says is `Variant for` a headword
//      (γένημα for γέννημα, `variantReadings`) is offered under the headword too, with the rules' junk of a stem that is the whole lemma (CONJ, PREP, V-PAI-1S) hidden by `junkReadings`. A reading made of one `madeUp` hides is hidden with it.
//  17. the noun and the adjective in the genders, cases and order a form allows (story mw-u2w5klk.661, a fold of .655, .636, .649, .650 and .656; `shapeReadings`, `adjectiveReadings`, `accentedAdjectiveFirst`, parser.ts `declinedNameReadings`): πρεσβυτέρα (a
//      comparative TAGNT heads as a noun, COMPARATIVE_NOUNS) as the adjective's feminine; ἡμίσεις (ἥμισυς, whose own stem is accented) in the feminine; κακόφρονι (a positive in -ων read as a comparative) in the positive; ἐγκρυφίας (a masculine in -ίας TBESG heads
//      as a neuter) as the masculine; εἵν as TBESG's indeclinable ἵν (N:N); a name in -θα, -βα, -φα or -χα (Δεβλάθα) in every case of the feminine; the unassimilated nasal and ττ of a form meeting its lemma's stem (πανμιγέσιν, παμμιγής); and the adjective in -ής
//      first of a form in a circumflex final η (ψευδῆ: the noun ψεῦδος's plural is ψεύδη), nothing dropped.
//  18. the degree forms (story mw-u2w5klk.662, a fold of .657 and .658; `degreeFamilies`, in `shapeReadings`): ONE rule for the lemma a comparative's or superlative's readings carry. TAGNT lemmatizes a degree under its positive (νέος A-ASN-C, μέγας
//      A-DSF-C) and TBESG and Morpheus head the comparative (νεώτερος, μείζων), so a form that is a degree's mark and an ending is offered, each case, number and gender its ending has, with -C or -S, under the positive's lemma and under its
//      own where it is a word of its own (μείζων, 'πλείων, πλεῖον', βέλτιστος, κάλλιστος, ἔχθιστος), with no candidate of either needed: φρονιμώτατος, ἀφρονέστατος, ἀσεβέστατε, ἰσχυρότεραι, βέλτιστα (the positive found in TBESG by the
//      form's stem and connecting vowel, -ος, -ής and -ων); the table of the irregular ones is IRREGULAR_SUPERLATIVES and IRREGULAR_COMPARATIVES; and a comparative's nominative in -ων has its feminine (ἐλάττων, `adjectiveReadings`).
//  19. an adjective TBESG heads only as a noun (story mw-u2w5klk.735; `NOUN_ADJECTIVES`, in `shapeReadings`): πίων (G:N), πυρίκαυστος, αἰχμάλωτος and λοιμός (G:N-M) are offered the adjective's A- reading of each case, number and gender the form's
//      ending has, with no candidate needed, and in place of a reading only Morpheus's cache had; a lemma not in the table is never read so (a noun in -ος is no adjective).
//  20. the listing's misses of 1 Kings, batch 910 (story mw-u2w5klk.717, a fold of .709, .711, .715 and .716): the indeclinable numerals in -καίδεκα as A-NUI (ἑκκαίδεκα, τρισκαίδεκα: `tidy` drops the rules' A-NUI of a lemma the New Testament does not show); the Ionic forms of ναῦς (`IONIC_SHIP`: νηί,
//      νηῶν, νῆες); a lemma Morpheus gives for the form in the very parsing the rules read it (σφῦρα N-NSF, TBESG's row with no part of speech, beside σφυρόν) is no `madeUp` ending of a real stem; a noun in -υς the rules read as a neuter alone is masculine and feminine
//      in the nominative (πέλεκυς, whose TBESG row says N-N); a mid-clause capital the New Testament does not show whose readings are all the rules' guess is a name, the guesses `hidden` (Νεισῷ, Ἀδαί); a superlative of a comparative TBESG heads (ἐξωτάτου: ἐξώτερος, ἐξώτατος,
//      not the verb TBESG's ἐξωτάτω would be); and an adverb in -ως of an adjective TBESG has (ἰδίως of ἴδιος).
//  21. the noun in the listing (story mw-u2w5klk.699, a fold of .693, .695, .696 and .697; `nounAsAdjective` and `madeUp`'s `sibling`, `SEPTUAGINT_MASCULINE`, `OTHER_CASE_LEMMAS`, `adjectiveReadings`): φύλαξ is no other ending of φυλακή (two stem consonants differ); ἅλων is masculine too; Ἀριὴλ is the name Ἀριήλ; φιλελεήμων has its feminine (and keeps it past the no-ending trim); a noun in -της, a name in -ων or the form of a participle in -ων has no A- reading.
//  22. the gaps of the Septuagint's names and of two nouns in -εύς (story mw-u2w5klk.787, a fold of .747, .750, .759, .760 and .763; `gapReadings`, called from `completeReadings`): χοεύς (TBESG's χοῦς N-M, the measure) and the -εῖς of a noun in -εύς in the nominative, vocative and accusative (ἱππεῖς); a mid-clause capital whose readings are all a rule's guess or Morpheus's (Μαναὴμ as Μαναήν, Σάμα as the island Σάμος, Ἀρά as the curse ἀρά) is also the name itself, in every case of both genders; a name only the listing's guess reads (Ἰωκάβα, Ἰαάρα, Ἀχεισάμα) in the masculine too; Ἀχειμάας in the dative and accusative; an indeclinable name in one gender (Χαναάν the land) in the other.
//     Story mw-u2w5klk.802 (a fold of .790, .793, .800 and .801; also in `gapReadings`): a masculine in -α or -ιά also in the feminine (Ἀβιά), a name in -αα, -αε or -ες (Σεμάα, Σάγαε, Κέδες) and Ἀσάν beside Ἀσά in the cases of both genders, a plural name in -ίμ, -είμ or -είν (Βααλείμ) in every case and gender of the plural; parser.ts declinedNameReadings: -είου also under -είας (Ἀμεσσείου).
//  23. the misses of the listing in 2 Chronicles (story mw-u2w5klk.788, a fold of .776, .783, .784, .785 and .786; `missedReadings`, the end of `shapeReadings`, and `UNBREATHED_LEMMAS` in `madeUp`): χιλίαν is χίλιοι's feminine beside the noun χιλιάς; πράξεις of a noun in -ις is the nominative, vocative and accusative; Λευείας is Λευΐτης N-APM; συνιόντων is συνίημι's participle; Ἀσάφ is a name beside the king Ἀσά; ἀριήλ is the name Ἀριήλ and the common noun ἀριήλ, never the lemma with no breathing.
//  24. the case and number slots the listing lacked (story mw-u2w5klk.744, a fold of .432, .435, .673, .674 and .675; the first, δεύτερος and χερουβίμ were fixed on main by .705 and the paradigm rules): a form with a breathing (αἰλάμ) is the same word as the rules' lemma written without one, so the indeclinable noun has its plural cases (`shapeReadings`' `unbreathed`); and the -ας of a first-declension feminine in -α is its genitive singular and its accusative plural, whichever spelling of the iota (ὑδρείας: `VIA_GENITIVE_ACCUSATIVE`, in `missedReadings`).
//  25. a name and the common word its letters spell, and the cases of a name (story mw-u2w5klk.774, a fold of .466, .680 and .727; `nameVersusCommon`, last in `completeReadings`, and `madeUp`'s `ofName`): an indeclinable name's lemma TBESG writes with no accent (Εννων) takes the form's own (Ἐννών); a form in lower case leads with its lower-case lemmas (ἐραστῶν: ἐραστής before the name Ἔραστος) and has the common word under a name the rules read (τύραννος, εὐοδία, κυρία: `madeUp` no longer hides κυρία N-ASF beside the name Κυρία); a capital mid-clause leads with the names (Ἀμμών before ἄμμος); Elijah's Ἠλειού is Ἡλίας in every case.
//  26. the slots the listing lacked for words that do not decline (story mw-u2w5klk.807, a fold of .679, .753, .779, .781, .669, .740, .804 and .809; `gapReadings` and `numeralReadings`): a noun in the Hebrew plural -ίμ whose lemma is the form's letters
//      (χερουβίμ) in every case, number and gender (`VIA_INDECLINABLE_SLOTS`), Αἰλὰμ mid-clause also under its capital lemma, a capital mid-clause in -εῖς as the plural of a noun in -εύς (Ἀμαζονεῖς), a name in -ας written -α (Νεεμία) in its other cases,
//      the perfect participle in -ότα as the masculine accusative singular (εἰδότα) and the numerals of two letters or more (ιβ᾽ δώδεκα, κθ᾽ εἴκοσι, ιδ᾽ δεκατέσσαρες) with the lexicon's τεσσαράκοντα. Ὀόλιβα's vocative (.679) and ἑκκαίδεκα's A-NUI (.753) already passed on main.
//  27. a capital name offered under its own spelling (story mw-u2w5klk.844, a fold of .829, .765, .830, .820 and .840; `gapReadings`, the one function): a `name` reading the listing made from a `rule:` reading's lemma, and an analogy's reading of a Hebrew-shaped form, are a guess
//      (Λωτάν as Λώτ, Βαάρ as Βάαλ, Ἠρά as Ἤρ, Ἀρειά as Ἄρειος Πάγος; not Ἰσσαχάρ beside TAGNT's Ἰσαχάρ, nor Ἰωβήλ beside Ἰωβέλ); a verse's or clause's first word with a Hebrew name's ending is the name where every reading is a guess (Ἁνάν, Ἰωάν); a name in -ία or
//      -εῖς beside a verb (Σαρουία, Ῥαφείς); a Hebrew name written in lower case elsewhere (Ἀραβά); a name TAGNT has in the nominative alone where the preposition's case fits no reading (Μακεδών after ἐκ); a capital word no rule, lexicon or Morpheus reads at
//      all (Νάγαι, Ἁσουβέ, Σάμαν, Ῥεμέλε, Βαναία at Ezr.10:35#1) is the form as its lemma in every case of both genders (not a verb's ending: `ZERO_VERBAL_ENDING`, and at a clause's start only an ending no verb has: a Hebrew name's, -αα, -αε, -αν, -ία, -η).
//  28. the slots a common noun was owed (story mw-u2w5klk.845, a fold of .741, .811, .821, .837 and .841; `commonNounSlots`): the accusative plural of a masculine in -ας whose lemma is its form (μανδραγόρας), the nominative of a breathed noun in -υς (ὀφρύς),
//      λιμός in the masculine and παῖς in the feminine (`SEPTUAGINT_MASCULINE`, `SEPTUAGINT_FEMININE`), and the dative of a form with an iota subscript (μαλακίᾳ), whose other cases `junkReadings` no longer lets crowd it out of the six readings kept.
//  29. the readings nothing gives their lemma (story mw-u2w5klk.847, a fold of .639, .642 and .685; `unfoundedReadings`): a noun's or an adjective's guess of a lemma TBESG heads as something else (χοῦς A-NSM), a masculine or feminine nominative of a form that is
//      its own stem in -ον (ἡγητέον A-NSM), and the noun in -σις read off a form accented on the ε of its -έσιν (ἀτελέσις for ἀτελέσιν) are hidden.
//  30. an adjective Morpheus reads as a noun (story mw-u2w5klk.900; `MORPHEUS_ADJECTIVES`, in `shapeReadings`): μέλας (Zec.6:2#15 μέλανες), τάλας, νῆστις, τετράπους, ὕπαιθρος and τέσσαρες (story mw-u2w5klk.936) are `N-` for Morpheus, which declines them in a table that holds nouns too; the A- reading is offered and the N- hidden.
//  31. a gender and a slot of a noun (story mw-u2w5klk.947, slice 1 of a fold of .780, .849, .911, .923 and .930): φάρμακος in the feminine (`SEPTUAGINT_FEMININE`, Mal.3:5#13 τὰς φαρμακούς) and πάροδος in the masculine (`SEPTUAGINT_MASCULINE`);
//      the noun πρεσβύτερος beside its positive adjective (πρεσβυτέρα N-NSF, Gen.19:31#4: `foldedReadings`); and a gender TBESG's rows of a lemma do not give hidden from the rules' guess of a form that is its own stem (χοῦς N-NSF: `wrongGender` in `unfoundedReadings`).
//      .780 (πράξεις N-NPF, the rule of .783) and .849 (λιμόν N-ASM, the table of .845) already passed on main.
//  32. slice 3 of that fold (story mw-u2w5klk.954): βοῦς, ἔριφος and γείτων in the feminine beside the masculine (`SEPTUAGINT_FEMININE`: τὰς βόας, Gen.18:7#4; τὰς ἐρίφους, Sol.1:8#18); .930 (χοῦς, Ecc.12:7#4) already passed on main.
//  33. a capital the rules guessed a common noun for, and the feminine of a nation (story mw-u2w5klk.958, slice 2 of a fold of .797 and .756; `nameAmongGuesses`, after the judge): a capital mid-clause that Swete writes in lower case nowhere and whose shown readings are all a rule's noun or adjective
//      (Χούς beside χοῦς, Gen.10:7#3) is also the name, the form as its lemma in each case of both genders; Αἰθιόπισσαν and Ἀράβισσαν, which no rule read, are the nouns in -ισσα. Ἅδα (1Ch.8:9#5), Ὠραί (1Ch.11:28#1) and Ἁνές (2Ki.19:13#13) already had their name readings on main.
//  34. slice 3 of that fold (story mw-u2w5klk.959, of .940; `nameAmongGuesses` and `neverCapitalisedName`): a capital in -ς that only a particle of other letters reads (Ὢς beside ὡς, Gen.10:23#4, 1Ch.1:42#11; Ἁνάς beside ἀνά, 1Ch.19:2#9), opening a clause or mid-clause, is also the name; and a lower-case word of
//      a Hebrew name's ending with the stress alone on its last syllable (φαλδὰς, χαβραθὰ, ἀργὰβ, ἐσεφεὶν) is read as that name where Swete writes its capital spelling nowhere (capitalForm false), none for an enclitic's verb, a common noun in -ιάς, a glued word or the ephod.
//  35. a name one letter off, and a contracted nominative (story mw-u2w5klk.949, slice 1 of a fold of .728 and .815): a capital word no lexicon reads is also offered the names that do not decline one letter from it, after
//      the form's own readings (`nameOneLetterApart`, last of all; Βάλα, Gen.46:21#4, which had none); χειμάρρους is χείμαρρος N-NSM too (`missedReadings`, 2Ki.3:17#14). Ὀχοζείας (2Ki.1:3#15) and Βαιθσαρεῖσα N-GSF
//      (2Ki.4:42#5) already passed on main.
//  36. the capital spelling of a lower-case word, and the king beside the singer (story mw-u2w5klk.960, slice 2 of that fold, of .817 and .818): a word in lower case whose capital spelling Swete writes mid-clause is also
//      offered that spelling's names, after its own readings, when it reads as no noun or adjective (κύρου, Ezr.5:17#21: Κῦρος; `lowerCaseSpelledName`); Ἀσάφ leads the king Ἀσά, whom TAGNT writes with its letters (`ownSpellingFirst`).
//  37. a fold of .976 and .980 (story mw-u2w5klk.981): a capital mid-clause on a word Swete also writes in lower case is the name too where the word before introduces a name or a list of names follows it (Φόρος,
//      Neh.7:8#2 and 10:14#4; Λοβόν, Ἐμάς, Γάλα; `nameAlsoInLowerCase`); and a word the listing gives a reading no longer says it has no candidate (Βάλα, Gen.46:21#4).
import { cngOf, withCng } from './agreement';
import { NOTE_NO_CANDIDATE, NOTE_NOT_IN_NT, type DerivedWord, type PendingWord, type WordCandidate } from './derive';
import { morpheusKey, voicesOf, type MorpheusCache } from './morpheus';
import { NO_NAMES, caseOf, formNameCandidates, formNameLemma, formNameReadings, hebrewNameReadings, iasNameForm, isCapital, listedLemma, lowerCaseNameReadings, nameBesideMorpheus, nameFromAdjective, nameOtherCase, nameOtherGender, nearNameReadings, widerNameReadings, type Candidate, type Parser } from './parser';
import { bareOf } from './swete';
import { type Analysis } from './tagnt';
import { posOf, type LexEntry, type Lexicon } from './tbesg';

export const NOTE_COMPLETED = 'readings added beside the candidates (Morpheus, the vocative, the feminine, the paradigm), junk left out: for the model';
const VIA_MORPHEUS = 'Morpheus: the second method, a build tool';
/** the other way round (story mw-u2w5klk.417): a vocative with no nominative beside it (ἀπερίτμητοι, whose one New Testament use, Acts 7:51, is an address) */
export const VIA_NOMINATIVE = 'the nominative beside the vocative: the same form in the plural and in the neuter';
export const VIA_VOCATIVE = 'the vocative beside the nominative: the same form in the plural and in the neuter';
export const VIA_FEMININE = 'the feminine beside the masculine: the Septuagint writes this noun feminine';
export const VIA_PRONOUN = 'the personal pronoun for the possessive code: TAGNT tags the stressed and the weak form of the genitive as the possessive';
export const VIA_SHORT_PRONOUN = 'the short form of the personal pronoun (μου, μοι, με, σου, σοι, σε): the same letters in any accent';
/** The short forms of ἐγώ and σύ by their bare letters (no accent, final sigma σ): the lemma and the parsing the form has. */
const SHORT_PRONOUNS: ReadonlyMap<string, readonly [string, string]> = new Map<string, readonly [string, string]>([
  ['μου', ['ἐγώ'.normalize('NFC'), 'P-1GS']],
  ['μοι', ['ἐγώ'.normalize('NFC'), 'P-1DS']],
  ['με', ['ἐγώ'.normalize('NFC'), 'P-1AS']],
  ['σου', ['σύ'.normalize('NFC'), 'P-2GS']],
  ['σοι', ['σύ'.normalize('NFC'), 'P-2DS']],
  ['σε', ['σύ'.normalize('NFC'), 'P-2AS']],
  // Swete's ἑμοί (Psa.27:1#13) writes the rough breathing for ἐμοί, a form no TAGNT row matches: ἐμοί is the pronoun's in any breathing (ἐμοῦ and ἐμέ are TAGNT rows already) (story mw-u2w5klk.590)
  ['εμοι', ['ἐγώ'.normalize('NFC'), 'P-1DS']],
]);
export const VIA_NEUTER_PLURAL ='the neuter plural nominative beside the accusative: the same form';
export const VIA_NEUTER_PLURAL_PRONOUN = 'the interrogative or indefinite pronoun in the neuter plural: τίνα and τινά are its nominative and accusative as well as the masculine and feminine accusative singular';
export const VIA_INDECLINABLE = 'an indeclinable noun: the same form in every case';
export const VIA_INDECLINABLE_PLURAL = 'an indeclinable noun: the same form in every case of the plural too, in the genders it has a plural in, and a Hebrew plural in -ίμ (χερουβίμ) in the singular too';
export const VIA_NEUTER_ON = 'a neuter in -ον that TBESG heads with -ος: the neuter is the lemma in -ον';
export const VIA_TWO_ENDING = 'the feminine of an adjective with two endings: the masculine form';
export const VIA_OTHER_CASE = 'the same letters in the other case: Swete prints this lemma in the case the lexicon and the rules do not have';
/**
 * The lemmas whose other case Swete's print has (story mw-u2w5klk.602, a finding of .557): the listing offered the lemma in the case the lexicon or a rule gave, and a choice that wrote the right case named no candidate,
 * so it stayed a guess (0.40, drawn with a mark, never quizzed). The lemma in the listing, by NFC, to the lemma offered beside it in each of its readings: the name δαβείρ (Debir, TBESG's own N:N headword; the
 * capital of Jos.12:13#2, 15:15#8, 15:15#12, 15:49#7) to Δαβείρ; Ἀντιλήμπτωρ (the name a capital mid-clause gave a form no lexicon has, Psa.90:2#4) to the common noun ἀντιλήμπτωρ, which Swete prints so seventeen
 * times; ἐμπυρισμός (the respelling of Ἐνπυρισμός, Num.11:3#8) to the place's name Ἐμπυρισμός. A lemma offered with a capital is offered only for a form written with one: δαβείρ in lower case is no capital's. The
 * reading is `beside`, last, so a choice that names no lemma takes the first reading as it did. One row a lemma, by the listing's own lemma: a new lemma of this kind is one row here, swept over the 60 books first.
 */
export const OTHER_CASE_LEMMAS: ReadonlyMap<string, string> = new Map([
  ['δαβείρ', 'Δαβείρ'],
  ['Ἀντιλήμπτωρ', 'ἀντιλήμπτωρ'],
  ['ἐμπυρισμός', 'Ἐμπυρισμός'],
  // (the name Ariel, Swete's Ἀριήλ and ἀριήλ: `missedReadings`, story mw-u2w5klk.788)
].map(([from, to]) => [from.normalize('NFC'), to.normalize('NFC')] as const));
/**
 * The lemmas `madeUp` never hides as another ending of a real stem (story mw-u2w5klk.715): a word of the same letters as a real lemma's stem that is a word of its own. σφῦρα (TBESG G9376 with no part of speech, the hammer)
 * beside σφυρόν (the ankle): the rules read it from the whole form, and Morpheus gives it as its own lemma, N-NSF (1Ki.6:12#13, Jer.27:23#6). A lemma Morpheus agrees to in the very parsing was swept over the 39 books first
 * and unhid 210 words (χίλιος, κάλος, ἄκρος, νομός: the other ending of one stem), so each is one row here. NFC.
 */
export const OWN_LEMMAS: ReadonlySet<string> = new Set(['σφῦρα', 'ἥμερος', 'πάρινος'].map((l) => l.normalize('NFC')));
export const VIA_NAME = 'a name written with a capital mid-clause: its own lemma, with the capital';
export const VIA_RESPELLED = 'the Septuagint spelling for the New Testament one: the form read as respelled';
export const VIA_UPSILON_ADJECTIVE = 'an adjective in -ύς: the case of one of its three endings (-ύς, -εῖα, -ύ)';
export const VIA_FEMININE_PLURAL = 'the first-declension feminine of an adjective in -ος: the neuter plural has the same form';
export const VIA_NUMERAL = 'a letter with a tick is a numeral: the number it stands for, in words (the cardinal, and the ordinal in a case)';
export const VIA_ARTICLE = 'the article before it is of another gender: the same case and number in the gender the article has';
/**
 * The lemmas TAGNT writes as a verb's stem or infinitive where the dictionary has the verb itself (story mw-u2w5klk.476): φαγεῖν (G5315, 96 words of the New Testament, ἐσθίω's aorist stem) is the verb ἐσθίω. The data ships
 * the dictionary lemma, so one verb is one lemma whether a layer settled the word, or a choice named TAGNT's φαγεῖν or the verb ἐσθίω. The listing's own sweep of TAGNT's verbs not in -ω, -μι or -μαι found no other
 * such lemma with a Septuagint count (δεῖ, ἔξεστι, χρή are verbs of their own that the dictionary lists so).
 */
export const SHIPPED_LEMMAS: ReadonlyMap<string, string> = new Map([['φαγεῖν', 'ἐσθίω']].map(([from, to]) => [from.normalize('NFC'), to.normalize('NFC')] as const));

/** The lemma a word ships under: the dictionary lemma of SHIPPED_LEMMAS, any other lemma as it is. */
export const shippedLemma = (lemma: string): string => SHIPPED_LEMMAS.get(lemma.normalize('NFC')) ?? lemma;

export const VIA_DICTIONARY = 'the dictionary lemma of the verb: TAGNT writes the aorist stem (φαγεῖν) where the verb is ἐσθίω';
export const VIA_JOINED = 'a compound Morpheus writes with a hyphen, joined as the lexicon has it';
export const VIA_PARADIGM = 'the paradigm of the verb: the same form, or the form of a stem the ending rules do not offer';

/** Nouns the lexicon (TBESG, the New Testament) gives masculine that the Septuagint writes feminine: φάρμακος is τὰς φαρμακούς, the sorceresses (Mal.3:5#13, story mw-u2w5klk.947), σχοῖνος is ἡ σχοῖνος, a line (Ps 138:3), and the name Μαδιάν the land, ἡ Μαδιάν (Jdg 6:16, 7:2); βοῦς the cow, τὰς βόας (Gen.18:7#4), ἔριφος the she-goat, τὰς ἐρίφους (Sol.1:8#18) and γείτων the neighbour, αἱ γείτονες (Rut.4:17#5; story mw-u2w5klk.954). By bare letters. */
export const SEPTUAGINT_FEMININE: ReadonlySet<string> = new Set(['σχοῖνος', 'Μαδιάν', 'παῖς', 'φάρμακος', 'βοῦς', 'ἔριφος', 'γείτων'].map(bareOf));
/** Nouns the lexicon gives feminine that the Septuagint writes masculine too: ἅλων, the threshing-floor, TBESG's ἡ ἅλων, is τὸν ἅλωνα (2Sa.24:21#23, 24:24#30; Rut.3:3#17), and πάροδος, TBESG's feminine, the traveller of 2Sa.12:4#3. By bare letters (story mw-u2w5klk.699, .947). */
export const SEPTUAGINT_MASCULINE: ReadonlySet<string> = new Set(['ἅλων', 'λιμός', 'πάροδος'].map(bareOf));
export const VIA_MASCULINE = 'the masculine beside the feminine: the Septuagint writes this noun masculine too';

/** The lemmas whose possessive TAGNT code (S-1SGSN) stands for the personal pronoun too (P-1GS): ἐγώ and σύ. By NFC lemma. */
export const PERSONAL_PRONOUNS: ReadonlySet<string> = new Set(['ἐγώ', 'σύ'].map((l) => l.normalize('NFC')));

/** The personal pronoun's code beside a possessive's of ἐγώ or σύ: S-1SGSN (person 1, singular, genitive) is P-1GS; undefined for any other code. */
export function pronounCode(lemma: string, morph: string): string | undefined {
  const m = /^S-([12])([SP])([GDA])[SP][MFN]$/.exec(morph);
  return m && PERSONAL_PRONOUNS.has(lemma.normalize('NFC')) ? `P-${m[1]}${m[3]}${m[2]}` : undefined;
}

/**
 * The candidates with each possessive code of ἐγώ or σύ listed as the personal pronoun it stands for (story mw-u2w5klk.393): TAGNT's `ἐγώ S-1SGSN` is ἐγώ P-1GS (the lemma ἐγώ with
 * a possessive tag is no reading; the possessive is ἐμός/σός). The reading keeps its count and its place; twins of the same code (S-1SGSN and S-1SGSM, one form) are one reading, with
 * the larger count. A choice that names the old code still finds it (`applyChoices`, `personalOf`).
 */
export function personal(candidates: readonly WordCandidate[]): WordCandidate[] {
  const out: WordCandidate[] = [];
  const converted = new Set<WordCandidate>();
  for (const c of candidates) {
    const pronoun = pronounCode(c.lemma, c.morph);
    const made: WordCandidate = pronoun ? { ...c, morph: pronoun, via: [...(c.via ?? []), VIA_PRONOUN] } : c;
    if (pronoun) converted.add(made);
    const twin = out.findIndex((x) => x.morph === made.morph && x.lemma === made.lemma && (pronoun || converted.has(x)));
    if (twin < 0) out.push(made);
    else if (made.support > out[twin].support) out[twin] = made;
  }
  return out;
}

type Out = DerivedWord | PendingWord;
const isPending = (w: Out): w is PendingWord => !('layer' in w);

/** A word the New Testament does not show, or shows only as a name (the candidates are all capitalised lemmas: βόες beside Βοόζ): the layers' candidates are a guess at it. */
export function unattested(word: PendingWord): boolean {
  if (word.notes.includes(NOTE_NOT_IN_NT)) return true;
  return word.candidates.length > 0 && word.candidates.every((c) => c.lemma !== c.lemma.toLowerCase() && c.lemma[0] === c.lemma[0].toUpperCase() && c.lemma[0] !== c.lemma[0].toLowerCase());
}

/**
 * Whether a part of speech fits a lemma TBESG gives none and the New Testament does not have, by the lemma's shape: a verb in -ω, -μι or -μαι is a verb; a comparative or superlative (-τερος,
 * -τατος, -ιστος) an adjective; any other a noun or an adjective. `letters` is bareOf(lemma).
 */
function shapeFits(letters: string, p: string): boolean {
  if (/(ω|μι|μαι)$/.test(letters)) return p === 'V';
  if (/(τατοσ|τεροσ|ιστοσ)$/.test(letters)) return p === 'A';
  return p === 'N' || p === 'A';
}

/** The endings of a comparative or superlative (σοφώτερος, κρείσσων, μέγιστος, πλείονες): a comparative's or superlative's parsing (-C, -S) needs one on the form. In bare letters (final sigma σ). */
const DEGREE_ENDING = /(τερ|τατ|ιστ|ιον|ιων|ιζων|σσον|σσων|ττον|ττων|ονα|ονεσ|ονοσ|ονι|ονων|ονασ)/;
/** The endings an adverb made from an adjective has (σοφῶς, σοφόν, σοφά, ταχύ), in bare letters. */
const ADVERB_ENDING = /(ωσ|ον|α|υ)$/;

/**
 * Whether the ending rules' parsing is one the form itself can be. A rule learned from a form of another lemma gives its parsing to any form with the same ending, so αἰνετός (Ps 47:2) came
 * with an adverb, an indeclinable adjective and every comparative and superlative: 20 parsings for the 2 it can be. An adverb of an adjective in -ος ends in -ως (or is its neuter), a
 * comparative or superlative parsing of it needs a comparative's or superlative's ending, and an indeclinable adjective or an interrogative or negative adverb is a word the New Testament has
 * shown the lemma as, never the rule's guess. A lemma that is an adverb or a comparative itself (περικύκλῳ, ἡσυχῇ, ὑπεράνωθεν, κρείττων) is not limited: the Septuagint's choices on them stand.
 * `form` is in bare letters.
 */
function plausible(form: string, lemma: string, morph: string, nt: ReadonlySet<string> | undefined): boolean {
  const [head, ...tail] = morph.split('-');
  const suffix = tail.at(-1) ?? '';
  if (head === 'A' && suffix === 'NUI') return nt?.has('A') === true;
  if (head === 'ADV' && (suffix === 'I' || suffix === 'N')) return nt?.has('ADV') === true;
  if (!/(οσ|ησ|υσ)$/.test(bareOf(lemma))) return true;
  if (head === 'ADV' && !nt?.has('ADV') && !ADVERB_ENDING.test(form)) return false;
  if ((head === 'A' || head === 'ADV') && (suffix === 'C' || suffix === 'S') && !DEGREE_ENDING.test(form)) return false;
  return true;
}

/**
 * The ending rules' candidates of a word without the junk (see 4 above); the candidates of layer 1, analogy and Morpheus are as they were, and a word is never left with none. What goes: a
 * contraction of another headword (ᾠδός) when the word has another candidate; a part of speech a lemma with none in TBESG and the New Testament cannot have by its shape (κατώτατος as a noun);
 * and a parsing the form cannot be (plausible). A lemma TBESG gives no part of speech is otherwise kept: κυρία, βλαστός, νομός, φαρμακία, σάρδιος, ἄρσην are Septuagint words the choices took.
 */
function tidy(candidates: readonly WordCandidate[], form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>): WordCandidate[] {
  const byRule = (c: WordCandidate): boolean => c.via?.[0]?.startsWith('rule:') === true;
  const entriesOf = (c: WordCandidate): LexEntry[] => (parser.lexicon.get(bareOf(c.lemma)) ?? []).filter((e) => e.lemma === c.lemma);
  const contraction = (c: WordCandidate): boolean => byRule(c) && !parser.ntPos.has(c.lemma) && entriesOf(c).some((e) => e.contracted);
  const another = candidates.some((c) => !contraction(c));
  const letters = bareOf(form);
  const kept = candidates.filter((c) => {
    if (!byRule(c)) return true;
    if (contraction(c)) return !another;
    const nt = parser.ntPos.get(c.lemma);
    const entries = entriesOf(c);
    if (!nt && entries.length > 0 && entries.every((e) => !e.pos) && !shapeFits(bareOf(c.lemma), posOf(c.morph))) return false;
    return plausible(letters, c.lemma, c.morph, nt);
  });
  return kept.length ? kept : [...candidates];
}

/** The verbs Morpheus names by a variant headword (bare) and the headword the dictionary has: καταλιμπάνω is καταλείπω, κυκλάζω κυκλόω, ἑψάω ἕψω, ἐξαείρω ἐξαίρω (story mw-u2w5klk.910; compounds of λιμπάνω by their pattern). */
const MORPHEUS_VARIANT_VERBS: ReadonlyMap<string, string> = new Map([['κυκλαζω', 'κυκλοω'], ['εψαω', 'εψω'], ['εξαειρω', 'εξαιρω']]);

export const VIA_VARIANT = 'the headword TBESG says this lemma is a variant for (γένημα, variant for γέννημα)';

/**
 * The headword of a lemma TBESG says is a variant for another (story mw-u2w5klk.631, from .469: Ecc.5:9#12 γένημα, `Variant for γέννημα (G1081)`; the model chose γέννημα, which the listing did not offer, a guess). The readings of
 * the rules' candidates (`rule:`) of such a lemma are offered under the headword too, beside, in its gender when TBESG gives the headword one (a neuter's N-ASN, not a masculine's). A word with no such lemma is as it was.
 */
function variantReadings(candidates: readonly WordCandidate[], parser: Pick<Parser, 'lexicon'>): WordCandidate[] {
  const out: WordCandidate[] = [];
  // a verb Morpheus names by a variant headword (καταλιμπάνω for καταλείπω, Zec.11:17#7; κυκλάζω, ἑψάω, ἐξαείρω) is offered under the dictionary's headword too, in the same parsing (story mw-u2w5klk.910)
  // whatever the candidate's source: where a rule's candidate is the very reading Morpheus gives, weighMorpheus adds none of its own and the candidate has no source (2Sa.5:21#2), and a rule reads ἐνκαταλιμπανόντων
  // (Psa.118:53#7, nu before a velar) as the variant verb when Morpheus has no entry for the form; the headword is offered beside all of them (story mw-u2w5klk.965)
  for (const c of candidates) {
    if (c.hidden || !c.morph.startsWith('V-')) continue;
    const bare = bareOf(c.lemma);
    const headword = MORPHEUS_VARIANT_VERBS.get(bare) ?? (bare.endsWith('λιμπανω') ? `${bare.slice(0, -7)}λειπω` : undefined);
    const entry = headword ? (parser.lexicon.get(bareOf(headword)) ?? []).find(isVerbEntry) : undefined;
    if (!entry || [...candidates, ...out].some((x) => x.lemma === entry.lemma && x.morph === c.morph)) continue;
    out.push(beside(entry.lemma, c.morph, VIA_VARIANT, 'morpheus'));
  }
  for (const c of candidates) {
    if (c.hidden || c.via?.[0]?.startsWith('rule:') !== true) continue;
    const headword = (parser.lexicon.get(bareOf(c.lemma)) ?? []).find((e) => e.lemma === c.lemma && e.variantOf)?.variantOf;
    const entry = headword ? (parser.lexicon.get(bareOf(headword)) ?? []).find((e) => e.lemma === headword && e.pos) : undefined;
    if (!entry) continue;
    const gender = /^G:N-([MFN])/.exec(entry.pos)?.[1];
    const cng = cngOf(c.morph);
    if (/^N-/.test(c.morph) && gender && cng && cng[2] !== gender) continue;
    if (!/^(N-|A-)/.test(c.morph) || [...candidates, ...out].some((x) => x.lemma === entry.lemma && x.morph === c.morph)) continue;
    out.push(beside(entry.lemma, c.morph, VIA_VARIANT));
  }
  return out;
}

/** The perfect middle/passive endings of a verb in -αίρω and -ωθέω, in bare letters: ἦρμαι, ἦρσαι, ἦρται, ἤρμεθα, ἦρνται. */
const PERFECT_ENDINGS: ReadonlyArray<readonly [string, string]> = [['μαι', '1S'], ['σαι', '2S'], ['ται', '3S'], ['μεθα', '1P'], ['νται', '3P']];
/** The endings of the aorist active indicative that follow -υσ- (ἔκλαυσα, ἔκλαυσας, ἔκλαυσεν, ἐκλαύσαμεν, ἐκλαύσατε, ἔκλαυσαν), bare. */
const AORIST_ENDINGS: ReadonlyArray<readonly [string, string]> = [['α', '1S'], ['ασ', '2S'], ['ε', '3S'], ['εν', '3S'], ['αμεν', '1P'], ['ατε', '2P'], ['αν', '3P']];
/** The endings of the contracted (liquid) future middle, in bare letters, with the person: -οῦμαι, -εῖται, -οῦνται (the second person singular -ῇ and -εῖ are left out: another verb's as often). */
const CONTRACTED_FUTURE_ENDINGS: ReadonlyArray<readonly [string, string]> = [['ουμαι', '1S'], ['ειται', '3S'], ['ουμεθα', '1P'], ['εισθε', '2P'], ['ουνται', '3P']];
/** The verbs whose contracted future has a stem the present does not show (bare tail of the form's stem, bare present): διαπεσεῖται of πίπτω, διαδραμοῦνται of τρέχω, ὀμοῦνται of ὄμνυμι, ὑπεραλοῦνται of ὑπεράλλομαι (story mw-u2w5klk.946). */
const CONTRACTED_FUTURE_STEMS: ReadonlyArray<readonly [string, string]> = [['πεσ', 'πιπτω'], ['δραμ', 'τρεχω'], ['ομ', 'ομνυμι'], ['αλ', 'αλλομαι']];

/** The endings of the future middle indicative, bare (the second person singular ῃ or ει). */
const FUTURE_ENDINGS: ReadonlyArray<readonly [string, string]> = [['ομαι', '1S'], ['η', '2S'], ['ει', '2S'], ['εται', '3S'], ['ομεθα', '1P'], ['εσθε', '2P'], ['ονται', '3P']];

/** What the form's tense stem is when the present stem `stem` (bare, without -ω) takes -σ-: a labial gives ψ, a guttural ξ, a dental σ; a vowel stem σ, lengthened or not. */
function futureStems(stem: string): string[] {
  const last = stem.slice(-1);
  const head = stem.slice(0, -1);
  if ('πβφ'.includes(last)) return [`${head}ψ`];
  if ('κγχ'.includes(last)) return [`${head}ξ`];
  if ('τδθζ'.includes(last)) return [`${head}σ`];
  const longer: Record<string, string> = { ε: 'η', α: 'η', ο: 'ω' };
  if (longer[last]) return [`${stem}σ`, `${head}${longer[last]}σ`];
  return [];
}

/** The endings the aorist passive indicative and subjunctive share in bare letters (-θη, -θης, -θητε), with the person. */
const PASSIVE_AORIST_ENDINGS: ReadonlyArray<readonly [string, string]> = [['θη', '3S'], ['θησ', '2S'], ['θητε', '2P']];

/** The endings of the perfect middle/passive participle in bare letters (final sigma σ), each with the cases, numbers and genders the ending is. */
const PERFECT_PARTICIPLE_ENDINGS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['μενοσ', ['NSM']], ['μενε', ['VSM']], ['μενου', ['GSM', 'GSN']], ['μενω', ['DSM', 'DSN']], ['μενον', ['ASM', 'NSN', 'ASN', 'VSN']], ['μενοι', ['NPM', 'VPM']],
  ['μενων', ['GPM', 'GPF', 'GPN']], ['μενοισ', ['DPM', 'DPN']], ['μενουσ', ['APM']], ['μενη', ['NSF', 'VSF', 'DSF']], ['μενησ', ['GSF']], ['μενην', ['ASF']],
  ['μεναι', ['NPF', 'VPF']], ['μεναισ', ['DPF']], ['μενασ', ['APF']], ['μενα', ['NPN', 'VPN', 'APN']],
];

/** The present stems a perfect stem's last letter can come from, as the endings of the verb (καλυμμ- is καλυπτ-/καλυβ-, πεισμ- is πειθ-, πλεγμ- is πλεκ-). */
const PERFECT_STEM_ENDINGS: Readonly<Record<string, readonly string[]>> = {
  μ: ['πτω', 'πω', 'βω', 'φω'],
  σ: ['θω', 'τω', 'δω', 'ζω', 'σω'],
  γ: ['γω', 'κω', 'χω', 'ττω', 'σσω', 'ζω', 'σγω', 'κνυμι'],
  κ: ['κω', 'χω', 'γω'],
  χ: ['χω', 'κω', 'γω'],
  ρ: ['ρω'],
  ν: ['νω'],
  λ: ['λω'],
};

/** The lemmas, as TBESG has them, a perfect participle's stem (the form without its -μεν- ending, bare) can be the perfect of: the reduplication (κε-) is taken off, and the stem's end read as each present stem it can be. */
function perfectParticipleLemmas(stem: string, lexicon: Lexicon): string[] {
  const vowels = 'αεηιουω';
  const last = stem.slice(-1);
  const bases: string[] = [];
  if (PERFECT_STEM_ENDINGS[last]) for (const e of PERFECT_STEM_ENDINGS[last]) bases.push(`${stem.slice(0, -1)}${e}`);
  // a vowel verb's perfect passive stem takes a -σ- (τετέλεσμαι: συντετελεσμένων is συντελέω; story mw-u2w5klk.946)
  if (last === 'σ' && 'αεο'.includes(stem.slice(-2, -1))) bases.push(`${stem.slice(0, -1)}ω`);
  // a verb in -αίνω has -ασ- (ὕφασμαι: καθυφασμένων is καθυφαίνω) and -αμ- before the participle's own μ (σεσήμαμμαι: προσεσημαμμένων); a verb in -είνω or -έννω that loses its ν takes -αμ- (ἔκταμμαι: ἀπεκταμμένων is ἀποκτείνω, ἀποκτέννω;
  // the stem's ablaut is put back, as `presentVowels` does for the deaugmented stems of rule 10c); story mw-u2w5klk.963
  if ((last === 'σ' || last === 'μ') && stem.slice(-2, -1) === 'α') bases.push(`${stem.slice(0, -2)}αινω`, ...(last === 'μ' ? [`${stem.slice(0, -2)}εινω`, `${stem.slice(0, -2)}εννω`] : []));
  // ῥώννυμι (ἔρρωμαι: ἐρρωμένων), the ρ doubled by the augment, off an augment ε that a prefix may have before it
  // a verb in -ύνω or -ίνω has -υμ- or -ιμ- before the participle's own μ (μεμακρυμμένου, πεπληθυμμένη)
  if (last === 'μ' && 'υι'.includes(stem.slice(-2, -1))) bases.push(`${stem.slice(0, -1)}νω`);
  if (stem.endsWith('ρρω')) bases.push(`${stem.slice(0, -3).replace(/ε$/u, '')}ρωννυμι`);
  if (vowels.includes(last)) {
    bases.push(`${stem}ω`);
    if (last === 'η') bases.push(`${stem.slice(0, -1)}εω`, `${stem.slice(0, -1)}αω`, `${stem.slice(0, -1)}ω`);
    if (last === 'ω') bases.push(`${stem.slice(0, -1)}οω`);
  }
  // a deponent has no active present stem in -ω: πεπορευμένοι is πορεύομαι (story mw-u2w5klk.450)
  for (const base of [...bases]) if (base.endsWith('ω')) bases.push(`${base.slice(0, -1)}ομαι`);
  const lemmas: string[] = [];
  for (const base of bases) {
    // the spellings the Septuagint has: the nasal not assimilated (ἐνκαταλελειμμένον, ἐγκαταλείπω), the stem's ι for the dictionary's ει (ἀπολελιμμένον, λείπω), a ῥ written with one ρ after the reduplication (ἐριμμένον, ῥίπτω)
    // and no ε before a consonant cluster the reduplication is (ἐσκευασμένον, σκευάζω); story mw-u2w5klk.775
    const written = new Set([base, assimilatedStart(base) ?? base]);
    for (const w of [...written]) {
      const diphthong = w.replace(/(?<![αεο])ι(?=[^αειουηω]+(ω|υμι)$)/u, 'ει');
      if (diphthong !== w) written.add(diphthong);
      if (/^ερ[^αειουηω]*[αειουηω]/u.test(w)) written.add(w.slice(1));
      if (/^ε(σκ|στ|σπ|ζ|ψ|ξ|βδ)/u.test(w)) written.add(w.slice(1));
      // καθερ- for καθαρ- (κεκαθερισμένον, 2Ma.14:36#14; story mw-u2w5klk.946)
      if (/καθερ/u.test(w)) written.add(w.replace('καθερ', 'καθαρ'));
    }
    const spellings = [...written];
    // the reduplication: a consonant and ε (κε-, πε-, λε-), after a prefix or at the start
    for (const spelling of [...spellings]) for (let i = 0; i + 1 < spelling.length; i++) if (!vowels.includes(spelling[i]) && spelling[i + 1] === 'ε') spellings.push(`${spelling.slice(0, i)}${spelling.slice(i + 2)}`);
    for (const spelling of spellings) {
      const lemma = verbOf(lexicon, spelling);
      if (lemma && !lemmas.includes(lemma)) lemmas.push(lemma);
    }
  }
  return lemmas;
}

/** The spellings of a stem (bare) with one reduplication taken out: a consonant and ε before the stem's own (βεβλ- is βλ-, after a prefix or at the start). */
function withoutReduplication(stem: string): string[] {
  const out: string[] = [];
  for (let i = 0; i + 1 < stem.length; i++) if (!'αεηιουω'.includes(stem[i]) && stem[i + 1] === 'ε') out.push(`${stem.slice(0, i)}${stem.slice(i + 2)}`);
  return out;
}

/** The spellings of a verb's prefix (bare), with the vowel it gives up before a vowel and the consonant it takes before another: the pieces `prefixChain` joins. */
const PREFIX_FORMS: ReadonlySet<string> = new Set([
  'αμφ', 'αμφι', 'αν', 'ανα', 'αντ', 'αντι', 'ανθ', 'απ', 'απο', 'αφ', 'δι', 'δια', 'εισ', 'εκ', 'εξ', 'εν', 'εμ', 'εγ', 'επ', 'επι', 'εφ', 'κατ', 'κατα', 'καθ', 'μετ', 'μετα', 'μεθ', 'παρ', 'παρα',
  'περ', 'περι', 'προ', 'προσ', 'συν', 'συ', 'συμ', 'συγ', 'συλ', 'υπερ', 'υπ', 'υπο', 'υφ',
]);

/** Whether `head` (bare) is nothing, or one prefix or several (ἐπαπ- of ἐπαποστέλλω), each as spelled before the vowel or consonant after it. */
function prefixChain(head: string): boolean {
  if (head === '') return true;
  for (let n = 1; n <= head.length; n++) if (PREFIX_FORMS.has(head.slice(0, n)) && prefixChain(head.slice(n))) return true;
  return false;
}

/**
 * The stems a perfect participle's stem (bare, its -μεν- ending off) can be when its augment is not a reduplication (story mw-u2w5klk.823): a perfect passive of a verb that begins with a vowel lengthens it
 * (ηὐλογ- of εὐλογέω, κατηρα- of καταράομαι, παρηλλαγ- of παραλλάσσω, ἐπηγγελ- of ἐπαγγέλλω), and a verb that has no reduplication takes the augment ε after its prefix (διεγνωσ- of διαγινώσκω, ἐπαπεσταλ- of
 * ἐπαποστέλλω); the stem as the verb writes it, the prefix's lost vowel back. A liquid stem's ablaut (σταλ-/στελ-) is `presentVowels`'.
 */
function deaugmentedStems(stem: string): string[] {
  const out = new Set<string>();
  for (let i = 0; i < stem.length - 2; i++) {
    const head = stem.slice(0, i);
    if (!prefixChain(head)) continue;
    const rest = stem.slice(i);
    const plain: string[] = [];
    if (rest.startsWith('ηυ')) plain.push(`ευ${rest.slice(2)}`);
    else if (rest.startsWith('η')) plain.push(`α${rest.slice(1)}`, `ε${rest.slice(1)}`);
    else if (rest.startsWith('ω')) plain.push(`ο${rest.slice(1)}`);
    for (const u of plain) out.add(`${head}${u}`);
    // the augment ε of a verb that has no reduplication, after its prefix: the prefix's own vowel is back
    if (i > 0 && rest.startsWith('ε') && !VOWEL_LETTERS.includes(rest[1])) for (const v of ['', 'α', 'ο', 'ι', 'ε']) out.add(`${head}${v}${rest.slice(1)}`);
  }
  out.delete(stem);
  return [...out];
}

/** One reading of a middle participle's stem: a verb and the tense whose participle the stem is (P present, F future, A first aorist, 2A second aorist). */
interface MiddleParticiple {
  lemma: string;
  tense: 'P' | 'F' | 'A' | '2A';
}

/**
 * The verbs a middle or passive participle's stem (the form without its -μεν- ending, bare) can be of, and the tense (story mw-u2w5klk.775: ῥυσάμενον, κτησάμενον, καταδουλωσάμενον, κοινολογησόμενον, ὀλοφυρομένων,
 * καταριπτομένων, ἀντικαταλλασσόμενον, ἐπιδεικνύμενον, ἐπανιστανομένων, δειλούμενον, μεταθέμενον, συνθέμενον had no candidate): by the vowel before -μεν-,
 *   -ο-  the thematic present (ὀλοφυρόμενος: ὀλοφύρομαι; ἀντικαταλλασσόμενος -ω), the Ionic present of a verb in -μι that takes -αν- (ἐπανιστανόμενος: ἐπανίστημι), δίδωμι's (διδόμενος, ἀποδόμενος) and the future
 *        (κοινολογησόμενος: the aorist's stem with its -σ-);
 *   -α-  the first aorist (ῥυσάμενος: ῥύομαι; κτησάμενος κτάομαι, καταδουλωσάμενος καταδουλόω: the aorist's stems, a deponent's -ομαι too) and the present of a verb in -αμι (ἱστάμενος);
 *   -ε-  τίθημι's present (τιθέμενος) and its second aorist (μεταθέμενος, συνθέμενος);
 *   -ω-  a contract verb's present in -άω (ἀγαπώμενος), -ου- one in -έω and -όω (δειλούμενος, ὁλοκαρπούμενος), -υ- a verb in -νυμι (ἐπιδεικνύμενος).
 * The second aorist of the verbs `SECOND_AORIST_STEMS` has is paradigm rule 11b's.
 */
function middleParticipleLemmas(stem: string, lexicon: Lexicon): MiddleParticiple[] {
  const out: MiddleParticiple[] = [];
  const add = (lemma: string | undefined, tense: MiddleParticiple['tense']): void => {
    if (lemma && !out.some((o) => o.lemma === lemma && o.tense === tense)) out.push({ lemma, tense });
  };
  const last = stem.slice(-1);
  const head = stem.slice(0, -1);
  if (stem.length < 4) return out;
  if (last === 'ο') {
    // a ῥ after a prefix is written with one ρ (καταριπτομένων: καταρρίπτω)
    const prefix = [...VERB_PREFIXES].find((p) => head.startsWith(`${p}ρ`) && 'αεηιουω'.includes(p.slice(-1)));
    for (const spelled of prefix ? [head, `${prefix}ρ${head.slice(prefix.length)}`] : [head]) {
      add(verbOf(lexicon, `${spelled}ω`), 'P');
      add(verbOf(lexicon, `${spelled}ομαι`), 'P');
    }
    if (head.endsWith('αν') && head.length > 4) add(verbOf(lexicon, `${head.slice(0, -2)}ημι`), 'P');
    if (head.endsWith('διδ')) for (const b of compoundBares(head.slice(0, -3), 'διδωμι')) add(verbOf(lexicon, b), 'P');
    if (head.endsWith('δ') && !head.endsWith('διδ')) for (const b of compoundBares(head.slice(0, -1), 'διδωμι')) add(verbOf(lexicon, b), '2A');
    if ('σξψ'.includes(head.slice(-1))) for (const lemma of aoristActiveLemmas(head, lexicon, true)) add(lemma, 'F');
  } else if (last === 'α') {
    if ('σξψ'.includes(head.slice(-1))) for (const lemma of aoristActiveLemmas(head, lexicon, true)) add(lemma, 'A');
    add(verbOf(lexicon, `${head}ημι`), 'P');
  } else if (last === 'ε') {
    if (head.endsWith('τιθ')) for (const b of compoundBares(head.slice(0, -3), 'τιθημι')) add(verbOf(lexicon, b), 'P');
    else if (head.endsWith('θ')) for (const b of compoundBares(head.slice(0, -1), 'τιθημι')) add(verbOf(lexicon, b), '2A');
  } else if (last === 'ω') {
    add(verbOf(lexicon, `${head}αω`), 'P');
    add(verbOf(lexicon, `${head}αομαι`), 'P');
  } else if (stem.endsWith('ου')) {
    for (const e of ['οω', 'εω', 'οομαι', 'εομαι']) add(verbOf(lexicon, `${stem.slice(0, -2)}${e}`), 'P');
  } else if (last === 'υ') add(verbOf(lexicon, `${stem}μι`), 'P');
  return out;
}

/** The verbs whose second aorist stem the ending rules cannot guess (bare present, bare aorist stem); a compound is the verb with a prefix (ἐκφύγῃ). */
const SECOND_AORIST_STEMS: ReadonlyArray<readonly [string, string]> = [
  ['φευγω', 'φυγ'], ['λειπω', 'λιπ'], ['λαμβανω', 'λαβ'], ['βαλλω', 'βαλ'], ['ευρισκω', 'ευρ'], ['εχω', 'σχ'], ['πιπτω', 'πεσ'], ['ερχομαι', 'ελθ'], ['αγω', 'αγαγ'],
  ['αποθνησκω', 'αποθαν'], ['οραω', 'ιδ'], ['λεγω', 'ειπ'], ['κραζω', 'κραγ'], ['πασχω', 'παθ'], ['τυγχανω', 'τυχ'], ['μανθανω', 'μαθ'], ['γινομαι', 'γεν'],
  // ἀφικνέομαι (ἀφικομένων, 2Ma.6:15#5) and the compounds of αἱρέω whose aorist stem is ἑλ- (ἀφελών, ἐπανελόμενον), story mw-u2w5klk.775
  ['ικνεομαι', 'ικ'], ['αιρεω', 'ελ'],
];

/** The second aorist subjunctive's endings in bare letters (the circumflexed -ῃ is -η), with the parsings of each: the active and the middle (the second person singular is the middle's -ῃ). */
const SECOND_AORIST_SUBJUNCTIVE: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['ω', ['V-2AAS-1S']], ['ησ', ['V-2AAS-2S']], ['η', ['V-2AAS-3S', 'V-2AMS-2S']], ['ωμεν', ['V-2AAS-1P']], ['ητε', ['V-2AAS-2P']], ['ωσιν', ['V-2AAS-3P']], ['ωσι', ['V-2AAS-3P']],
  ['ωμαι', ['V-2AMS-1S']], ['ηται', ['V-2AMS-3S']], ['ωμεθα', ['V-2AMS-1P']], ['ησθε', ['V-2AMS-2P']], ['ωνται', ['V-2AMS-3P']],
];

/** The verbs whose second aorist stem is one consonant or two (bare present, bare stem): τίθημι θ-, ἵστημι στ-, δίδωμι δ-, γινώσκω γν-, βαίνω β- (θῶσιν, ὑποστῶσιν, ἀποδῶσιν, καταγνῶσιν, παραβῶσιν; story mw-u2w5klk.939). */
const ATHEMATIC_AORIST_STEMS: ReadonlyArray<readonly [string, string]> = [['τιθημι', 'θ'], ['ιστημι', 'στ'], ['διδωμι', 'δ'], ['γινωσκω', 'γν'], ['βαινω', 'β']];

/** The second aorist participle's endings in bare letters, active, with the case, number and gender each is (story mw-u2w5klk.478: the vocatives are left to the nominatives' forms). */
const SECOND_AORIST_PARTICIPLE_ACTIVE: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['ων', ['NSM']], ['ουσα', ['NSF']], ['ον', ['NSN', 'ASN']], ['οντοσ', ['GSM', 'GSN']], ['ουσησ', ['GSF']], ['οντι', ['DSM', 'DSN']], ['ουση', ['DSF']], ['οντα', ['ASM', 'NPN', 'APN']],
  ['ουσαν', ['ASF']], ['οντεσ', ['NPM']], ['ουσαι', ['NPF']], ['οντων', ['GPM', 'GPN']], ['ουσων', ['GPF']], ['ουσιν', ['DPM', 'DPN']], ['ουσι', ['DPM', 'DPN']], ['ουσαισ', ['DPF']],
  ['οντασ', ['APM']], ['ουσασ', ['APF']],
];

/** The second aorist participle's endings, middle (ἐπιλαβόμενος, γενόμενος). */
const SECOND_AORIST_PARTICIPLE_MIDDLE: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['ομενοσ', ['NSM']], ['ομενη', ['NSF', 'DSF']], ['ομενον', ['NSN', 'ASN', 'ASM']], ['ομενου', ['GSM', 'GSN']], ['ομενησ', ['GSF']], ['ομενω', ['DSM', 'DSN']], ['ομενην', ['ASF']],
  ['ομενοι', ['NPM']], ['ομεναι', ['NPF']], ['ομενα', ['NPN', 'APN']], ['ομενων', ['GPM', 'GPF', 'GPN']], ['ομενοισ', ['DPM', 'DPN']], ['ομεναισ', ['DPF']], ['ομενουσ', ['APM']], ['ομενασ', ['APF']],
];

/** The endings of the future active indicative after its tense stem, bare (the second person singular -εις, the third plural -ουσιν). */
const FUTURE_ACTIVE_ENDINGS: ReadonlyArray<readonly [string, string]> = [['ω', '1S'], ['εισ', '2S'], ['ει', '3S'], ['ομεν', '1P'], ['ετε', '2P'], ['ουσιν', '3P'], ['ουσι', '3P']];

/** The present stems (bare, with -ω) a future stem in -ψ- or -ξ- can come from: ἐπανήξ- is ἐπανήκω (story mw-u2w5klk.414). A stem in -σ- is too common a form (the aorist subjunctive, the vowel verbs) to be read so. */
function presentsOfFutureStem(stem: string): string[] {
  const head = stem.slice(0, -1);
  if (stem.endsWith('ψ')) return ['πω', 'βω', 'φω', 'πτω'].map((e) => `${head}${e}`);
  // a verb in -σκω or -σγω has the guttural's -ξ- too (ἀναμίξαι is ἀναμίσγω, story mw-u2w5klk.775)
  if (stem.endsWith('ξ')) return [...['κω', 'γω', 'χω', 'σσω', 'ττω'], ...(VOWEL_LETTERS.includes(head.slice(-1)) ? ['σγω', 'σκω'] : [])].map((e) => `${head}${e}`);
  return [];
}

/** The present stems a passive tense stem's last consonant can come from, with the verb's -ω (ἀποστραφ- is ἀποστρέφω, διαρπαγ- διαρπάζω, κρυφ- κρύπτω, ἐγερ- ἐγείρω). */
const PASSIVE_STEM_ENDINGS: Readonly<Record<string, readonly string[]>> = {
  φ: ['πτω', 'πω', 'βω', 'φω'], π: ['πτω', 'πω'], β: ['πτω', 'βω'], γ: ['γω', 'κω', 'χω', 'ζω', 'σσω', 'ττω'], κ: ['κω'], χ: ['χω', 'κω', 'γω', 'ζω', 'σσω', 'ττω'],
  σ: ['θω', 'τω', 'δω', 'ζω', 'σω'], ρ: ['ρω'], λ: ['λω', 'λλω'], ν: ['νω'], μ: ['μω'], τ: ['τω'], δ: ['δω'], ζ: ['ζω'],
};

/** A stem with the vowel before its last consonant as the present has it: the aorist passive's α is the present's ε, αι or ει (στραφ-/στρεφ-, χαρ-/χαιρ-, φθαρ-/φθειρ-), its ε an ει (ἐγερ-/ἐγειρ-). */
function presentVowels(stem: string): string[] {
  const m = /^(.*?)([αε])([^αειουηω]*)$/.exec(stem);
  if (!m) return [stem];
  const [, head, vowel, tail] = m;
  return [stem, ...(vowel === 'α' ? ['ε', 'αι', 'ει'] : ['ει']).map((v) => `${head}${v}${tail}`)];
}

/** The aspirated form of a prefix's last consonant before a rough breathing: ὑπ-ἵστημι is ὑφίστημι, κατ-ἵστημι καθίστημι, ἀντ-ἵστημι ἀνθίστημι. */
const ASPIRATED: Readonly<Record<string, string>> = { π: 'φ', τ: 'θ', κ: 'χ' };

/**
 * The bare verbs a prefix and a bare verb can be written as (story mw-u2w5klk.498; the callers look each up in TBESG): the two as they are; the prefix without its last vowel before a verb that
 * begins with one (ἀπ- and ὠθέω, ἀν- and ἐνεχ- of ἀνα-); that consonant aspirated (ὑφίστημι, ἀποκαθίστημι); ἐξ for ἐκ; ἐκ for ἐξ before a consonant (ἐξ-ενεχθ- is ἐκφέρω); συ- as συν-; and a -ν-
 * assimilated to the verb's first letter (ἐμπίμπλημι, συμπλέκω).
 */
function compoundBares(prefix: string, base: string): string[] {
  const out = [`${prefix}${base}`];
  if (!prefix) return out;
  const first = base[0] ?? '';
  const last = prefix.slice(-1);
  if (VOWEL_LETTERS.includes(first)) {
    if (VOWEL_LETTERS.includes(last)) {
      const elided = prefix.slice(0, -1);
      out.push(`${elided}${base}`);
      const rough = ASPIRATED[elided.slice(-1)];
      if (rough) out.push(`${elided.slice(0, -1)}${rough}${base}`);
    }
    if (prefix.endsWith('εκ')) out.push(`${prefix.slice(0, -2)}εξ${base}`);
  } else if (prefix.endsWith('εξ')) out.push(`${prefix.slice(0, -2)}εκ${base}`);
  if (prefix.endsWith('συ')) out.push(`${prefix}ν${base}`);
  if (prefix.endsWith('ν')) {
    const assimilated = /[πβφψμ]/.test(first) ? 'μ' : /[κγχξ]/.test(first) ? 'γ' : first === 'λ' ? 'λ' : first === 'ρ' ? 'ρ' : '';
    if (assimilated) out.push(`${prefix.slice(0, -1)}${assimilated}${base}`);
  }
  return [...new Set(out)];
}

/** The stem as the Septuagint spells a compound of ἐν- or συν- before a consonant it is assimilated to in the dictionary (ἐνπλησθήσονται is ἐμπίμπλημι, συνπλακήσονται συμπλέκω). */
function assimilatedStart(stem: string): string | undefined {
  const m = /^(εν|συν)(.)(.*)$/.exec(stem);
  if (!m) return undefined;
  const [, prefix, first, rest] = m;
  const assimilated = /[πβφψμ]/.test(first) ? 'μ' : /[κγχξ]/.test(first) ? 'γ' : first === 'λ' ? 'λ' : first === 'ρ' ? 'ρ' : '';
  return assimilated ? `${prefix.slice(0, -1)}${assimilated}${first}${rest}` : undefined;
}

/**
 * The tense stems (bare, the -θ- of the passive or the -σ-'s ending off) of verbs whose present does not look like them, with the present's bare letters (story mw-u2w5klk.470, .498): ἐγνώσθην of γινώσκω,
 * ἐβρώθην of ἐσθίω, ὤφθην of ὁράω, ἐλήφθην of λαμβάνω, ἐτέθην of τίθημι, ἐχύθην of χέω, ἐβλήθην of βάλλω, ἐσβέσθην of σβέννυμι, ἐπλήσθην of πίμπλημι, ἠνέχθην of φέρω, ἐρρίφην of ῥίπτω, ἐρράγην
 * of ῥήγνυμι, ἐτάφην of θάπτω, ἐτάκην of τήκω, ἐσάπην of σήπω, ἐτάθην of τείνω, ἐτρώθην of τιτρώσκω, ἐσώθην of σῴζω, ὠσ- of ὠθέω, ὀλεσ- of ὄλλυμι, στησ- (the first aorist and the future) of ἵστημι (story mw-u2w5klk.956: περιστήσωσιν). A tail is the end of the stem the form has; what stands before it is the prefix (compoundBares joins it to the present).
 */
const IRREGULAR_STEMS: ReadonlyArray<readonly [string, string]> = [
  ['γνωσ', 'γινωσκω'], ['γνωσ', 'γιγνωσκω'], ['βρω', 'εσθιω'], ['οφ', 'οραω'], ['ληφ', 'λαμβανω'], ['τε', 'τιθημι'], ['χυ', 'χεω'], ['βλη', 'βαλλω'], ['σβεσ', 'σβεννυμι'], ['πλησ', 'πιμπλημι'],
  ['ενεχ', 'φερω'], ['ριφ', 'ριπτω'], ['ριφ', 'ρριπτω'], ['ραγ', 'ρηγνυμι'], ['ταφ', 'θαπτω'], ['ωσ', 'ωθεω'], ['ολεσ', 'ολλυμι'], ['στα', 'ιστημι'], ['στησ', 'ιστημι'], ['ενηνεγ', 'φερω'], ['μνησ', 'μιμνησκω'], ['διδαχ', 'διδασκω'],
  ['ιλασ', 'ιλασκομαι'], ['πλασ', 'πλασσω'], ['πασ', 'πασσω'], ['τρωσ', 'τιτρωσκω'], ['πρησ', 'πιμπρημι'], ['τα', 'τεινω'], ['τρω', 'τιτρωσκω'], ['βοσκη', 'βοσκω'], ['σω', 'σωζω'], ['τακ', 'τηκω'], ['σαπ', 'σηπω'], ['κλαυσ', 'κλαιω'], ['καυ', 'καιω'], ['σχε', 'εχω'], ['αλω', 'αλισκω'], ['ρυ', 'ρεω'], ['αισθη', 'αισθανομαι'], ['πετασ', 'πεταννυμι'], ['βη', 'βαινω'],
];

/** The bare verbs a tense stem of IRREGULAR_STEMS can be of, the prefix before the tail joined to the present (a tail that begins with a vowel is also read with the vowel its prefix gave up: ἀπ-ενεχθ- is ἀποφέρω). */
function irregularBares(stem: string): string[] {
  const out: string[] = [];
  for (const [tail, present] of IRREGULAR_STEMS) {
    if (!stem.endsWith(tail)) continue;
    const prefix = stem.slice(0, -tail.length);
    for (const p of VOWEL_LETTERS.includes(tail[0]) && prefix ? [prefix, ...['α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`)] : [prefix]) out.push(...compoundBares(p, present));
  }
  return [...new Set(out)];
}

/**
 * The presents a tense stem in -η- can have when it is not a vowel verb's (story mw-u2w5klk.527): a liquid verb whose tense takes -η- (οἰκτειρῆσαι of οἰκτείρω, διαμεμαρτύρησαι of διαμαρτύρομαι) and a verb with a nasal in its
 * present (ἐξαμαρτῆσαι of ἐξαμαρτάνω, ἐκβλαστῆσαι of ἐκβλαστάνω, αἰσθηθήσεται of αἰσθάνομαι). `base` is the stem before the η.
 */
function etaStemPresents(base: string, nasalOnly = false): string[] {
  return [...(nasalOnly ? [] : [`${base}ω`, `${base}ομαι`]), `${base}ανω`, `${base}ανομαι`];
}

/**
 * The present stems (bare, with -ω) of a verb whose passive tense stem is `stem` (the form without -ησ- or -θησ-): a vowel stem takes -ω, a consonant stem its present's consonant. `first` is the -θη- passive.
 * Bare forms of verbs with another present stem come first (IRREGULAR_STEMS), with the prefix joined to them.
 */
function passivePresents(stem: string, first: boolean): string[] {
  const last = stem.slice(-1);
  // a present that does not look like the passive's stem (story mw-u2w5klk.470): ἐπιγνωσθήσεται is ἐπιγινώσκω, βρωθήσεται ἐσθίω; a stem in -σ- after a vowel is a vowel verb's (τελεσθήσεται, ἀκουσθήσεται)
  const irregular: string[] = [];
  irregular.push(...irregularBares(stem));
  if (first && last === 'σ' && 'αεηιουω'.includes(stem.slice(-2, -1))) irregular.push(...['ω', 'εω', 'αω', 'οω'].map((e) => `${stem.slice(0, -1)}${e}`));
  if (irregular.length) return [...irregular, ...passivePresentsRegular(stem, first)];
  return passivePresentsRegular(stem, first);
}

function passivePresentsRegular(stem: string, first: boolean): string[] {
  const last = stem.slice(-1);
  const head = stem.slice(0, -1);
  if ('αεηιουω'.includes(last)) {
    if (!first) return [];
    return [`${stem}ω`, ...(last === 'η' ? [`${head}εω`, `${head}αω`, ...(head.endsWith('ε') ? [`${head}ω`] : [])] : []), ...(last === 'ω' ? [`${head}οω`, `${head}αω`] : [])];
  }
  const out: string[] = [];
  for (const v of presentVowels(stem)) for (const e of PASSIVE_STEM_ENDINGS[last] ?? []) out.push(`${v.slice(0, -1)}${e}`);
  return out;
}

/**
 * The endings after the aorist passive stem of λαμβάνω, λημφθ- (the Septuagint's spelling: the New Testament has ληφθ-, ἐλήφθη), in bare letters, with the parsings each is: the indicative with its augment
 * (the subjunctive's -θῇ is the same letters), the subjunctive, the imperative, the infinitive and the participle (story mw-u2w5klk.439: ἐλήμφθη, λημφθῆναι, λημφθέντα).
 */
const LEMPHTH_ENDINGS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['ην', ['V-API-1S']], ['ησ', ['V-API-2S', 'V-APS-2S']], ['η', ['V-API-3S', 'V-APS-3S']], ['ημεν', ['V-API-1P']], ['ητε', ['V-API-2P', 'V-APS-2P', 'V-APM-2P']], ['ησαν', ['V-API-3P']],
  ['ω', ['V-APS-1S']], ['ωμεν', ['V-APS-1P']], ['ωσιν', ['V-APS-3P']], ['ωσι', ['V-APS-3P']], ['ηναι', ['V-APN']], ['ητι', ['V-APM-2S']], ['ητω', ['V-APM-3S']], ['ητωσαν', ['V-APM-3P']],
  ['εισ', ['V-APP-NSM']], ['εν', ['V-APP-NSN', 'V-APP-ASN']], ['εντοσ', ['V-APP-GSM', 'V-APP-GSN']], ['εντι', ['V-APP-DSM', 'V-APP-DSN']], ['εντα', ['V-APP-ASM', 'V-APP-NPN', 'V-APP-APN']],
  ['εισα', ['V-APP-NSF']], ['εισησ', ['V-APP-GSF']], ['ειση', ['V-APP-DSF']], ['εισαν', ['V-APP-ASF']], ['εντεσ', ['V-APP-NPM']], ['εισαι', ['V-APP-NPF']], ['εντων', ['V-APP-GPM', 'V-APP-GPN']],
  ['εισων', ['V-APP-GPF']], ['εισιν', ['V-APP-DPM', 'V-APP-DPN']], ['εισι', ['V-APP-DPM', 'V-APP-DPN']], ['εισαισ', ['V-APP-DPF']], ['εντασ', ['V-APP-APM']], ['εισασ', ['V-APP-APF']],
];

/** The verbs (bare lemma letters) a prefix before λημφθ- can be a compound of: the prefix as it is, with the augment's ε off (ἀνελήμφθη: ἀνα- lost its α before it), and a -ν- before the λ assimilated (συνλημφθ-: συλλαμβάνω). */
function lemphthPrefixes(prefix: string): string[] {
  const out = [prefix];
  if (prefix.endsWith('ε')) {
    const head = prefix.slice(0, -1);
    out.push(head, ...['α', 'ο', 'ι'].map((v) => `${head}${v}`));
  }
  for (const p of [...out]) {
    if (p.endsWith('ν')) out.push(`${p.slice(0, -1)}λ`);
    if (/ν(?=[πβφψμ])/u.test(p)) out.push(p.replace(/ν(?=[πβφψμ])/gu, 'μ'));
  }
  return out;
}

/** The endings of the second aorist imperative, active and middle, with the person (the second plural -ετε, the third plural -έτωσαν). */
const SECOND_AORIST_IMPERATIVE: ReadonlyArray<readonly [string, string]> = [
  ['ετωσαν', 'V-2AAM-3P'], ['οντων', 'V-2AAM-3P'], ['ετω', 'V-2AAM-3S'], ['ετε', 'V-2AAM-2P'], ['ε', 'V-2AAM-2S'],
  ['εσθωσαν', 'V-2AMM-3P'], ['εσθων', 'V-2AMM-3P'], ['εσθω', 'V-2AMM-3S'], ['εσθε', 'V-2AMM-2P'], ['ου', 'V-2AMM-2S'],
];

/** The second aorist imperative second singular active of ἔχω that is written -ές (ἐπίσχες, ἀπόσχες: story mw-u2w5klk.478); the others of the verbs above end in -ε. */
const SECOND_AORIST_IMPERATIVE_ES: ReadonlyArray<string> = ['σχ'];

/**
 * The gender a TBESG row gives a noun for the dative plural and the accusative of -σις: its own ('G:N-F'), or, for a row that gives no part of speech or a wrong one ('G:V' on ἀνθομολόγησις, 'G:N' on ἔγκτησις,
 * '' on ῥῦσις and on γένημα; story mw-u2w5klk.630), the one its ending says: a noun in -μα is neuter, a noun in -σις feminine.
 */
function nominalGender(entry: LexEntry): 'M' | 'F' | 'N' | undefined {
  const given = /N-([MFN])/.exec(entry.pos)?.[1];
  if (given) return given as 'M' | 'F' | 'N';
  if (!/^(G:[NV])?$/.test(entry.pos)) return undefined;
  const lemma = bareOf(entry.lemma);
  if (/μα$/.test(lemma) && !isVerbEntry(entry)) return 'N';
  return /σισ$/.test(lemma) ? 'F' : undefined;
}

/** A noun in -σις whose TBESG row calls it masculine (ἄπωσις, ἀμφίασις): feminine all the same. */
const sisNoun = (entry: LexEntry): boolean => /σισ$/.test(bareOf(entry.lemma)) && /^G:N-M$/.test(entry.pos);

/** A form's own accent without the one a following enclitic gives it (κατάστασίν, Wis.12:12#25: κατάστασις, not κατάστασίς): where a form has two accents, the last goes. */
function withoutEncliticAccent(form: string): string {
  const nfd = [...form.normalize('NFD')];
  const accents = nfd.flatMap((ch, i) => (/[\u0300\u0301\u0342]/u.test(ch) ? [i] : []));
  if (accents.length >= 2) nfd.splice(accents[accents.length - 1], 1);
  return nfd.join('').normalize('NFC');
}

/**
 * The lemma a dative plural in -μασιν of a noun TBESG lacks can have (story mw-u2w5klk.630: ὀλισθρήμασιν, χρώμασιν, ψεύμασιν): the form without its -σιν, with the accent a nominative in -μα carries. The dative's accent is
 * the genitive's, on the syllable before the -μα; the nominative's is the antepenult's where it has three syllables (ἐπιχείρημα, ὀλίσθημα, δαπάνημα, λεύκωμα, χρύσωμα) and the penult's, a circumflex where
 * its vowel is long, where it has two (χρῶμα, ψεῦμα, ῥῆμα). The accent is a guess from the ending alone, the one reading a word with no candidate can have.
 */
function maLemmas(form: string): string[] {
  const letters = form.normalize('NFD').replace(/[\u0300\u0301\u0342]/gu, '').replace(/[σς]ιν?$/u, '');
  const chars = [...letters];
  const isMark = (ch: string): boolean => /\p{M}/u.test(ch);
  // the nuclei: each vowel, a diphthong as one; `at` is the character that carries the accent
  const nuclei: Array<{ at: number; long: boolean }> = [];
  for (let i = 0; i < chars.length; i++) {
    if (!/[αεηιουω]/u.test(chars[i])) continue;
    const marks = (from: number): string => { let m = ''; for (let k = from + 1; k < chars.length && isMark(chars[k]); k++) m += chars[k]; return m; };
    let j = i + 1;
    while (j < chars.length && isMark(chars[j])) j++;
    if (j < chars.length && /[αεηιουω]/u.test(chars[j]) && ['αι', 'ει', 'οι', 'υι', 'αυ', 'ευ', 'ου', 'ηυ', 'ωυ'].includes(chars[i] + chars[j]) && !marks(j).includes('\u0308')) {
      nuclei.push({ at: j, long: true });
      i = j;
    } else nuclei.push({ at: i, long: 'ηω'.includes(chars[i]) || marks(i).includes('\u0345') });
  }
  const n = nuclei.length;
  if (n < 2) return [];
  const accented = (k: number, mark: string): string => {
    const out = [...chars];
    out[nuclei[k].at] += mark;
    return out.join('').normalize('NFC');
  };
  return [n >= 3 ? accented(n - 3, '\u0301') : accented(n - 2, nuclei[n - 2].long ? '\u0342' : '\u0301')];
}

/**
 * The lemmas (bare) a dative plural in -σι(ν) or -ξι(ν) can be of, from its form without the -ι(ν): the nominative of a stem in -κ-, -γ-, -χ-, -π-, -β- or -φ- (σάρξ), -ων, -ον and -ους (ἀνελεήμων, τετράπους),
 * -ην, -ις, -ος, -ης, -υς, -ηρ (ποιμέσιν, πόλεσιν, ἔθνεσιν, πήχεσιν), -μα (σώμασιν) and -ευς (βασιλεῦσιν); and of a stem that drops its vowel (story mw-u2w5klk.499): θυγατράσιν, μητράσιν and
 * ἀνδράσιν are -τηρ and -νηρ (the -ρα- is the stem's -ερ- or -ηρ- gone), and a stem in -ηρ keeps its η before the σ (μυκτῆρσιν).
 */
function dativePluralLemmas(s: string): string[] {
  // a stem in -γ- written -γξιν (μάστιγξιν of μάστιξ), and a stem in -ντ- or -ν- that keeps its ν before the σ (ἐλέφανσιν of ἐλέφας, λέοντσιν; story mw-u2w5klk.630): the ν goes and the rest is a dative plural of its own
  if (/γξ$/.test(s)) return [s, `${s.slice(0, -2)}ξ`];
  if (/[αο]νσ$/.test(s) && s.length > 4) return dativePluralLemmas(`${s.slice(0, -2)}σ`);
  // ἀρήν, whose stem is ἀρν-: ἄρνασι
  if (/ρνασ$/.test(s)) return [`${s.slice(0, -4)}ρην`];
  if (/[ξψ]$/.test(s)) return [s];
  if (s.endsWith('οσ')) return ['ων', 'ον', 'ουσ'].map((e) => `${s.slice(0, -2)}${e}`);
  if (s.endsWith('εσ')) return ['ην', 'ισ', 'οσ', 'ησ', 'υσ', 'ηρ'].map((e) => `${s.slice(0, -2)}${e}`);
  if (/μασ$/.test(s)) return [s.slice(0, -1), ...(/αγμασ$/.test(s) ? [`${s.slice(0, -5)}ηγμα`] : [])];
  if (s.endsWith('ευσ')) return [s];
  if (s.endsWith('ηρσ')) return [s.slice(0, -1)];
  if (s.endsWith('ρασ')) {
    const head = s.slice(0, -3);
    return [...new Set([`${head}ηρ`, ...(head.endsWith('δ') ? [`${head.slice(0, -1)}ηρ`] : [])])];
  }
  // a stem in -τ- or -δ- drops it before the -σιν (story mw-u2w5klk.554): αἰχμάλωσιν is the dative plural of αἰχμάλωτος, ἐλπίσιν of ἐλπίς (-ιδ-), λαμπάσιν of λαμπάς
  // (a stem of four letters is none of these: τρισίν is τρεῖς's, not τρίτος's)
  if (/[αιυω]σ$/.test(s) && s.length > 4) return [`${s.slice(0, -1)}τοσ`, ...(/[αι]σ$/.test(s) ? [s] : [])];
  return [];
}

/**
 * THE rule for a nominal's ending the layers' stem guess misses (story mw-u2w5klk.499, a fold of .471 and .475): the dative plural of the third declension (σαρξί, ἀνελεήμοσιν, ποιμέσιν, σώμασιν,
 * βασιλεῦσιν, and the stems that drop a vowel, θυγατράσιν: dativePluralLemmas) with the nominative's lemma, each gender its part of speech has; the accusative singular of a noun in -σις (ἔκθεσιν); and the
 * nominal endings of a comparative in -ων (ἥττονες of ἥσσων: the Septuagint writes -ττ- where TBESG has -σσ-, and TBESG heads the comparative that is a word of its own), each with the comparative's -C.
 * `bare` is the form's letters (bareOf), `offer` adds a reading when the lemma is not undefined. A lemma is offered only when `lexicon` (TBESG) has it.
 */
function nominalEndingReadings(bare: string, lexicon: Lexicon, offer: (lemma: string | undefined, morph: string) => void, alone?: string): void {
  const dative = /^(.*[σξψ])ιν?$/.exec(bare);
  let datived = false;
  if (dative) {
    for (const lemma of dativePluralLemmas(dative[1])) {
      for (const entry of lexicon.get(lemma) ?? []) {
        const gender = nominalGender(entry);
        if (gender) {
          offer(entry.lemma, `N-DP${gender}`);
          datived = true;
        } else if (/(^|[ /])G:A\b/.test(entry.pos)) {
          for (const gender of 'MN') offer(entry.lemma, `A-DP${gender}`);
          if (entry.twoEnding || /ησ$/.test(lemma)) offer(entry.lemma, 'A-DPF');
          datived = true;
        }
      }
    }
    // the dative plural of a noun whose stem has a ν the nominative lacks (ῥισίν, Wis.2:2#16: ῥίς, stem ῥιν-): TBESG heads the stem (ῥίν, N-F), so the lemma is its ν as a ς; read only when the word has no candidate
    if (alone && !datived && /ισ$/.test(dative[1])) {
      for (const entry of lexicon.get(`${dative[1].slice(0, -1)}ν`) ?? []) {
        if (/ιν$/.test(bareOf(entry.lemma)) && nominalGender(entry) === 'F') offer(`${entry.lemma.slice(0, -1)}ς`, 'N-DPF');
      }
    }
    // a noun in -μα TBESG lacks (ὀλισθρήμασιν, χρώμασιν, ψεύμασιν; story mw-u2w5klk.630) is read from the form alone when the word has no candidate: the lemma is the form without its -σιν, in the accents it can have
    if (alone && !datived && /μασιν?$/.test(bare) && bare.length > 6 && !isCapital(alone)) for (const lemma of maLemmas(alone)) offer(lemma, 'N-DPN');
  }
  // an adjective in -ής TBESG lacks (δυσμενέσι, δαψιλέσι; story mw-u2w5klk.660) is read from the form alone when the word has no candidate and its -έσι(ν) has the accent on the ε (a noun's dative plural in -εσιν is accented
  // earlier, ἔκθεσιν): the lemma is the stem with -ής, the one form of the -ής adjective's three genders
  if (alone && !datived && /εσιν?$/.test(bare) && bare.length > 5 && !isCapital(alone)) {
    const spelled = alone.normalize('NFC').replace(/ν$/, '');
    if (spelled.endsWith('έσι')) for (const gender of 'MNF') offer(`${spelled.slice(0, -3)}ής`, `A-DP${gender}`);
  }
  // the dative plural of a perfect active participle (γεγονόσι, ἀπολωλεκόσιν, πεποιθόσιν) and of the contracted present participle of a verb in -ίημι (συνιοῦσιν; story mw-u2w5klk.660): the ending's own stem
  for (const r of participleDativeReadings(bare, lexicon)) offer(r.lemma, r.morph);
  // the accusative singular of a noun in -σις (ἔκθεσιν, ἐπικράτησιν, ἐκλύτρωσιν): the lemma is the form with its -ν as a -ς
  if (/[εηωα]σιν$/.test(bare)) {
    const entries = lexicon.get(`${bare.slice(0, -1)}σ`) ?? [];
    // a row with no part of speech, or a wrong one (ἀνθομολόγησις 'G:V'), counts for a word with no candidate and for a form in -ησιν or -εσιν: in -ωσιν and -ασιν it may be a verb's (ζῶσιν)
    for (const entry of entries) {
      const own = /N-F/.test(entry.pos);
      if (/ις$/.test(entry.lemma) && (own || ((nominalGender(entry) === 'F' || sisNoun(entry)) && (alone || /[εη]σιν$/.test(bare))))) offer(entry.lemma, 'N-ASF');
    }
    // a noun TBESG lacks (ἐπικράτησιν, ἔκθεσιν; story mw-u2w5klk.553) is read from the form alone (`alone`, the form in its own spelling) when the word has no candidate, in -ησιν and -εσιν only: a form in -ωσιν
    // is a verb's subjunctive as often (λύωσιν; paradigmReadings' last step reads it when no rule gave the word a verb's reading), in -ασιν a perfect's third plural or a dative plural, and a capital is a name. In -τασιν, -βασιν and -φρασιν (κατάστασιν, πρόσβασιν, μετάφρασιν) it is a noun
    // with its accent not on the α (a perfect's third plural is accented before the -κασιν, -νασιν; story mw-u2w5klk.630)
    const noun = /[εη]σιν$/.test(bare) || (/(τ|β|φρ)ασιν$/.test(bare) && !/α[\u0300\u0301\u0342]σι/u.test(alone?.normalize('NFD') ?? ''));
    if (alone && entries.length === 0 && noun && bare.length > 6 && !isCapital(alone) && alone.normalize('NFC').endsWith('ν')) offer(`${withoutEncliticAccent(alone.normalize('NFC').slice(0, -1))}ς`, 'N-ASF');
  }
  // the plural of a comparative in -ων (ἥττονες, ἥσσονας, κρείττονες, πλείονες, ἥττους): the lemma with its -σσ- or -ττ-, the parsing a comparative's -C
  for (const [ending, codes] of ON_ADJECTIVE_ENDINGS) {
    if (!['ονεσ', 'ονασ', 'ουσ', 'ονοσ', 'ονι', 'ονων'].includes(ending) || bare.length <= ending.length + 1 || !bare.endsWith(ending)) continue;
    const stem = bare.slice(0, -ending.length);
    for (const spelled of new Set([stem, stem.replace(/ττ/, 'σσ'), stem.replace(/σσ/, 'ττ')])) {
      const letters = `${spelled}ων`;
      if (!/(ιων|ιζων|σσων|ττων)$/.test(letters)) continue;
      for (const entry of lexicon.get(letters) ?? []) {
        if (!/(^|[ /])G:A\b/.test(entry.pos)) continue;
        for (const code of codes) offer(entry.lemma, `A-${code}-C`);
      }
    }
  }
}

/**
 * The perfect active stems the ending rules cannot guess from the present (story mw-u2w5klk.660): the bare presents (as TBESG spells them) and the stem of their perfect participle, before its -ως, -ότες, -όσι.
 * A stem in -κ- is a first perfect (V-RAP), any other a second perfect, which TAGNT parses V-2RAP and the parser lists beside V-RAP. A regular perfect in -κ- (λελυκόσιν) needs no row: perfectParticipleLemmas takes the reduplication off.
 */
const PERFECT_ACTIVE_STEMS: ReadonlyArray<readonly [readonly string[], string]> = [
  [['γινομαι'], 'γεγον'], [['πειθω'], 'πεποιθ'], [['ολλυω', 'ολλυμι'], 'ολωλεκ'], [['ερχομαι'], 'εληλυθ'], [['οραω'], 'εωρακ'], [['λεγω'], 'ειρηκ'], [['ευρισκω'], 'ευρηκ'], [['εχω'], 'εσχηκ'],
  [['λαμβανω'], 'ειληφ'], [['βαινω'], 'βεβηκ'], [['θνησκω'], 'τεθνηκ'], [['ιστημι'], 'εστηκ'], [['τιθημι'], 'τεθεικ'], [['διδωμι'], 'δεδωκ'], [['γινωσκω'], 'εγνωκ'], [['γραφω'], 'γεγραφ'],
];

/**
 * The readings of a dative plural of a participle the nominal rules miss (story mw-u2w5klk.660, a fold of .644 and .637): the perfect active participle in -όσι(ν), its stem from `PERFECT_ACTIVE_STEMS` (with a prefix:
 * compoundOf) or a regular perfect in -κ-, as V-RAP-DPM and DPN, beside V-2RAP when the stem has no -κ-; and the contracted present participle of a verb in -ίημι (συνιοῦσιν, ἀφιοῦσιν), whose form is the third
 * plural's too. Only a verb TBESG has is offered. `bare` is the form's letters.
 */
function participleDativeReadings(bare: string, lexicon: Lexicon): Array<{ lemma: string; morph: string }> {
  const out: Array<{ lemma: string; morph: string }> = [];
  const perfect = (lemma: string | undefined, second: boolean): void => {
    if (!lemma) return;
    for (const code of second ? ['R', '2R'] : ['R']) for (const gender of 'MN') out.push({ lemma, morph: `V-${code}AP-DP${gender}` });
  };
  const dative = /^(.{4,})οσιν?$/.exec(bare);
  if (dative) {
    const stem = dative[1];
    let listed = false;
    for (const [presents, perfectStem] of PERFECT_ACTIVE_STEMS) {
      if (!stem.endsWith(perfectStem)) continue;
      listed = true;
      const prefix = stem.slice(0, -perfectStem.length);
      if (prefix.length === 1) continue;
      for (const present of presents) perfect(prefix === '' ? verbOf(lexicon, present) : compoundOf(lexicon, prefix, present), !perfectStem.endsWith('κ'));
    }
    // a stem in -κ- the table lacks is a regular perfect (λελυκόσιν); one it has is read only by its row (ἐφεστηκόσιν is not ἔστω's)
    if (!listed && stem.endsWith('κ')) for (const lemma of perfectParticipleLemmas(stem.slice(0, -1), lexicon)) perfect(lemma, false);
  }
  const contracted = /^(.{2,})ιουσιν?$/.exec(bare);
  if (contracted) {
    const lemma = verbOf(lexicon, `${contracted[1]}ιημι`);
    if (lemma) for (const morph of ['V-PAP-DPM', 'V-PAP-DPN', 'V-PAI-3P']) out.push({ lemma, morph });
  }
  return out.filter((o, i) => out.findIndex((p) => p.lemma === o.lemma && p.morph === o.morph) === i);
}

/** The verb of a prefix and a bare verb: the prefix as it is, or without its vowel before a verb that begins with one (ἐπι- and ἔχω are ἐπέχω, ἐπίσχωμεν its second aorist subjunctive). */
function compoundOf(lexicon: Lexicon, prefix: string, base: string): string | undefined {
  const whole = verbOf(lexicon, `${prefix}${base}`);
  if (whole) return whole;
  // ἀφικνέομαι's stem ἱκ- keeps its iota after a prefix (ἀφ-ικ-): διοικῶν is no διϊκνέομαι (story mw-u2w5klk.775)
  if (base === 'ικνεομαι') return undefined;
  if (prefix.length > 2 && 'αεηιουω'.includes(prefix.slice(-1)) && 'αεηιουω'.includes(base[0] ?? '') && !/^(περι|προ)$/.test(prefix.slice(-4)) && !prefix.endsWith('περι') && !prefix.endsWith('προ')) return verbOf(lexicon, `${prefix.slice(0, -1)}${base}`);
  return undefined;
}

/**
 * The verbs whose third plural in -οσαν the New Testament and the parser lack (story mw-u2w5klk.539; bare present, the stem with its -οσαν or -σαν, the parsing): the second aorists of SECOND_AORIST_STEMS' active
 * verbs (not λέγω's and ὁράω's: εἴποσαν and ἴδοσαν are read by their respellings, whose lemmas are the lexicon's own) and δίδωμι's δο-σαν, τρέχω's δραμ-οσαν; the imperfects of ἐσθίω (ἔσθον) and ῥίπτω. One table, one rule (`osanReadings`), for παρενεβάλοσαν, ἐχέδοσαν, ἐπεδράμοσαν, κατέσθοσαν and ὑπερίπτοσαν.
 */
const OSAN_VERBS: ReadonlyArray<readonly [string, string, string]> = [
  ...SECOND_AORIST_STEMS.filter(([lemma]) => !['γινομαι', 'λεγω', 'οραω'].includes(lemma)).map(([lemma, stem]) => [lemma, `${stem}οσαν`, 'V-2AAI-3P'] as const),
  ['διδωμι', 'δοσαν', 'V-2AAI-3P'], ['τρεχω', 'δραμοσαν', 'V-2AAI-3P'], ['εσθιω', 'εσθοσαν', 'V-IAI-3P'], ['ριπτω', 'ριπτοσαν', 'V-IAI-3P'],
];

/** The prepositions a compound's prefix is: a verb the lexicon has no compound of with one of these is read as the simple verb (ὑπερ-ῥίπτω, which TBESG lacks, as ῥίπτω). */
const VERB_PREFIXES = new Set(['υπερ', 'περι', 'παρα', 'προσ', 'προ', 'κατα', 'μετα', 'αντι', 'υπο', 'επι', 'απο', 'δια', 'εισ', 'εκ', 'εξ', 'εν', 'συν', 'ανα', 'αμφι']);

/**
 * The readings of a bare form in -οσαν from `OSAN_VERBS`: what stands before the tail is the augment (ε), a prefix, or a prefix and the augment (παρεν-ε-βαλοσαν); the prefix is joined to the verb as
 * compoundBares does, with its lost vowel back (ἐπ-: ἐπι-) and ἐχ- for ἐκ-. A verb in ῥ- after a prefix in -ρ is written with the ρ once (ὑπερ-ίπτοσαν): only that spelling is read as the simple verb when the
 * lexicon has no compound. The compound must be a verb TBESG has; the simple verb is read when the form has no prefix.
 */
function osanReadings(bare: string, lexicon: Lexicon): Array<{ lemma: string; morph: string }> {
  const out: Array<{ lemma: string; morph: string }> = [];
  if (!bare.endsWith('οσαν')) return out;
  for (const [verb, tail, morph] of OSAN_VERBS) {
    for (const t of verb.startsWith('ρ') ? [tail, tail.slice(1)] : [tail]) {
      const fused = t !== tail;
      if (!bare.endsWith(t)) continue;
      const head = bare.slice(0, -t.length);
      if (fused && !head.endsWith('ρ')) continue;
      for (const prefix of new Set([head, head.endsWith('ε') ? head.slice(0, -1) : head])) {
        let lemma: string | undefined;
        if (prefix === '') lemma = fused ? undefined : verbOf(lexicon, verb);
        else if (prefix.length > 1) {
          const prefixes = [prefix, ...['α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`), ...(prefix.endsWith('χ') ? [`${prefix.slice(0, -1)}κ`] : [])];
          for (const p of prefixes) for (const joined of compoundBares(p, verb)) lemma ??= verbOf(lexicon, joined);
          if (!lemma && fused && VERB_PREFIXES.has(prefix)) lemma = verbOf(lexicon, verb);
        }
        if (lemma && !out.some((o) => o.lemma === lemma && o.morph === morph)) out.push({ lemma, morph });
      }
    }
  }
  return out;
}

/** The nth reading of a verb TBESG has with these bare letters, as its NFC lemma; undefined when TBESG has no such verb. */
const verbOf = (lexicon: Lexicon, bare: string): string | undefined => lexicon.get(bare)?.find(isVerbEntry)?.lemma;

/**
 * Verbs the Septuagint has that TBESG lacks and Morpheus knows (story mw-u2w5klk.775: the forms are in the books Morpheus's cache does not cover, or Morpheus's reading of them is not a code the mapping makes): each is a dictionary
 * lemma the paradigm rules (not the ending rules) may read a form as, as a row with no part of speech, as TBESG's own added rows are. ὀλοφυρομένων (3Ma.4:2#18), καταψευδόμενον (Wis.1:11#18), κοινολογησόμενον (1Ma.15:28#10),
 * ἀντικαταλλασσόμενον (Sir.46:12#13), ἐπανελόμενον (2Ma.14:2#4), ἀναμίσγω (ἀναμίξαι, Eze.46:14#17: Morpheus's lemma for it), ἐκφαίνω (ἐκφάνωσιν, Sir.38:33#18: the liquid aorist subjunctive, rule 19; story mw-u2w5klk.895), ἀπομαίνομαι (ἀπομανῶσιν, Dan.12:4#16: the second aorist passive subjunctive, rule 19b; story mw-u2w5klk.937).
 * Story mw-u2w5klk.956: the verbs of nine subjunctives the Septuagint has and the New Testament lacks (Morpheus's lemmas, for a book or a host with no cache): συμποιέω (συνποιῶσιν, 1Es.6:27#9), ὑπαγορεύω (1Es.6:29#21),
 * διεραυνάω (Wis.13:7#7), ἐπευθυμέω (Wis.18:6#13), ἐπιπροσθέω (Sip.1:10#2), ἐπεκχέω (Jdt.15:4#23) and μετεγείρω (1En.22:13#40).
 * Story mw-u2w5klk.963: the verbs of seven perfect passive participles (rules 10 and 10c): φιλοπονέω (πεφιλοπονημένων, Sip.1:12#7), σκευάζω (ἐσκευασμένον, Sir.49:1#6), ὑπογράφω (ὑπογεγραμμένον, 2Ma.11:17#10),
 * προαποδείκνυμι (προαποδεδιγμένων, 3Ma.2:25#14), μηχανάομαι (μεμηχανημένων, 3Ma.5:28#12), προσημαίνω (προσεσημαμμένων, 3Ma.5:47#27) and ἀπαγορεύω (ἀπηγορευμένων, 4Ma.1:34#11).
 */
const LEXICON_LACKS: ReadonlyArray<string> = ['ὀλοφύρομαι', 'καταψεύδομαι', 'κοινολογέω', 'ἀντικαταλλάσσω', 'ἐπαναιρέω', 'ἀναμίσγω', 'ἐκφαίνω', 'ἀπομαίνομαι', 'θωρακίζω', 'συμποιέω', 'ὑπαγορεύω', 'διεραυνάω', 'ἐπευθυμέω', 'ἐπιπροσθέω', 'ἐπεκχέω', 'μετεγείρω', 'φιλοπονέω', 'σκευάζω', 'ὑπογράφω', 'προαποδείκνυμι', 'μηχανάομαι', 'προσημαίνω', 'ἀπαγορεύω'].map((l) => l.normalize('NFC'));
const WITH_LACKS = new WeakMap<Lexicon, Lexicon>();
/** The lexicon with `LEXICON_LACKS` in it, where TBESG has none of that spelling (once for a lexicon). */
function withLexiconLacks(lexicon: Lexicon): Lexicon {
  const known = WITH_LACKS.get(lexicon);
  if (known) return known;
  const extended: Lexicon = new Map(lexicon);
  for (const lemma of LEXICON_LACKS) if (!extended.has(bareOf(lemma))) extended.set(bareOf(lemma), [{ lemma, pos: '' }]);
  WITH_LACKS.set(lexicon, extended);
  return extended;
}

/** A verb's lemma as TBESG writes it: -ω, -ῶ, -μι, -μαι. */
const VERB_LEMMA_ENDING = /(ω|ῶ|μι|μαι)$/u;

/** The adverbs in -ω that TBESG gives no part of speech and that are no comparative in -τερω or -τατω: παρέξω ("outside"); the only one among the empty-part-of-speech rows (mw-u2w5klk.588). Bare. */
const ADVERBS_IN_OMEGA: ReadonlySet<string> = new Set(['παρεξω']);

/**
 * Whether a TBESG row is a verb: its part of speech says so, or it gives none (ὑπεροράω, ἀπορρέω, καταπίμπρημι, ἀπασπάζομαι: about two hundred rows are
 * STEPBible's LSJ-derived entries, written without one) and its lemma ends as a verb's does, which a comparative adverb in -ω (ἐξωτέρω) and παρέξω are told from (mw-u2w5klk.526, .588).
 */
function isVerbEntry(e: LexEntry): boolean {
  if (e.pos) return e.pos.includes('V');
  const bare = bareOf(e.lemma);
  return VERB_LEMMA_ENDING.test(e.lemma.normalize('NFC')) && !/(τερω|τατω)$/.test(bare) && !ADVERBS_IN_OMEGA.has(bare);
}


const VOWEL_LETTERS = 'αεηιουω';
/** The temporal augment on a bare stem's first vowel: α and ε are η, ο is ω, αι is η, αυ and ευ are ηυ; ι, υ and ου stay. */
function frontAugment(stem: string): string[] {
  const m = /^(αι|αυ|ευ|ου|[αεοιυ])(.*)$/.exec(stem);
  if (!m) return [];
  const long: Record<string, string> = { α: 'η', ε: 'η', ο: 'ω', αι: 'η', αυ: 'ηυ', ευ: 'ηυ' };
  return long[m[1]] ? [`${long[m[1]]}${m[2]}`] : [];
}

/** The prepositions of a compound verb as they stand before a vowel: elided (παρα- is παρ-), εκ as εξ, περι and προ whole. */
function prefixForms(p: string): string[] {
  if (p === 'εκ') return ['εξ', 'εκ'];
  if (p === 'περι' || p === 'προ' || !VOWEL_LETTERS.includes(p.slice(-1))) return [p];
  return [p.slice(0, -1), p];
}

/**
 * The stems a bare verb stem has in an augmented tense: a syllabic ε-, a temporal lengthening, the augment inside a compound (ἐπι- and βάλλω: ἐπεβαλλ-) and, where the verb's own first
 * vowel is also lengthened, both (ἐνοχλέω is ἠνώχλησα, παρενοχλέω παρηνώχλησα: story mw-u2w5klk.449). `s` is bare, the verb's -εω, -αω or -οω off.
 */
function augmentedStems(s: string, depth = 0): string[] {
  const out = new Set<string>();
  if (VOWEL_LETTERS.includes(s[0] ?? '')) for (const v of frontAugment(s)) out.add(v);
  else out.add(`ε${s}`);
  if (depth < 2) {
    for (const p of PREFIXES) {
      for (const form of prefixForms(p)) {
        if (!s.startsWith(form) || s.length <= form.length + 1) continue;
        const rest = s.slice(form.length);
        for (const v of augmentedStems(rest, depth + 1)) if (VOWEL_LETTERS.includes(v[0]) || form === p) out.add(`${form}${v}`);
        // the prefix's own ε is lengthened too when the verb's first vowel is (ἠνώχλησα)
        if (form[0] === 'ε' && VOWEL_LETTERS.includes(rest[0] ?? '')) for (const long of frontAugment(form)) for (const v of frontAugment(rest)) out.add(`${long}${v}`);
      }
    }
  }
  return [...out];
}
const PREFIXES = ['αμφι', 'ανα', 'αντι', 'απο', 'δια', 'εισ', 'εκ', 'εν', 'επι', 'κατα', 'μετα', 'παρα', 'περι', 'προ', 'προσ', 'συν', 'υπερ', 'υπο'];

/** The endings of the aorist active and passive indicative of a contract verb after its augmented stem (ἠνώχλησας, ἠνωχλήθην), by the verb's contract vowel: the person and number of each. */
const CONTRACT_AORISTS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = Object.fromEntries(
  [['ε', 'η'], ['α', 'η'], ['ο', 'ω']].map(([contract, long]) => [
    contract,
    [
      ...(['α', 'ασ', 'ε', 'εν', 'αμεν', 'ατε', 'αν'] as const).map((e, i) => [`${long}σ${e}`, `V-AAI-${['1S', '2S', '3S', '3S', '1P', '2P', '3P'][i]}`] as const),
      ...(['ην', 'ησ', 'η', 'ημεν', 'ητε', 'ησαν'] as const).map((e, i) => [`${long}θ${e}`, `V-API-${['1S', '2S', '3S', '1P', '2P', '3P'][i]}`] as const),
    ],
  ]),
);

const augmentIndexes = new WeakMap<Lexicon, Map<string, string[]>>();
/** The lexicon's contract verbs by `<contract vowel>|<an augmented stem>`: the augmented stems of augmentedStems for each. Built once for a lexicon. */
function augmentIndex(lexicon: Lexicon): Map<string, string[]> {
  const known = augmentIndexes.get(lexicon);
  if (known) return known;
  const index = new Map<string, string[]>();
  for (const [bare, entries] of lexicon) {
    const m = /^(.+)([εαο])ω$/.exec(bare);
    const entry = entries.find(isVerbEntry);
    if (!m || !entry) continue;
    for (const stem of augmentedStems(m[1])) {
      const key = `${m[2]}|${stem}`;
      index.set(key, [...(index.get(key) ?? []), entry.lemma]);
    }
  }
  augmentIndexes.set(lexicon, index);
  return index;
}

/** The endings of the aorist passive participle's feminine after -θεισ- (bare), with the case, number and gender. */
const AORIST_PASSIVE_PARTICIPLE_FEMININE: ReadonlyArray<readonly [string, string]> = [['α', 'NSF'], ['ησ', 'GSF'], ['αν', 'ASF'], ['ων', 'GPF'], ['αισ', 'DPF'], ['ασ', 'APF'], ['αι', 'NPF']];

/** The first aorist subjunctive's endings after the stem of a liquid verb (ὑφάνῃς), bare, with the person. */
const LIQUID_SUBJUNCTIVE: ReadonlyArray<readonly [string, string]> = [['ω', '1S'], ['ησ', '2S'], ['η', '3S'], ['ωμεν', '1P'], ['ητε', '2P'], ['ωσιν', '3P'], ['ωσι', '3P']];

/** ὅδε's forms by their bare letters, with the cases, numbers and genders each is (ἥδε, οἵδε, τάδε, τόνδε): TAGNT's demonstrative code D-. */
const HODE_FORMS: Readonly<Record<string, readonly string[]>> = {
  οδε: ['NSM'], ηδε: ['NSF'], τοδε: ['NSN', 'ASN'], τουδε: ['GSM', 'GSN'], τησδε: ['GSF'], τωδε: ['DSM', 'DSN'], τηδε: ['DSF'], τονδε: ['ASM'], τηνδε: ['ASF'],
  οιδε: ['NPM'], αιδε: ['NPF'], ταδε: ['NPN', 'APN'], τωνδε: ['GPM', 'GPF', 'GPN'], τοισδε: ['DPM', 'DPN'], ταισδε: ['DPF'], τουσδε: ['APM'], τασδε: ['APF'],
};

/** The aorist subjunctive of ἁλίσκομαι (ἁλῷ, ἁλῶ, ἁλῶσιν), whose forms have no stem the rules could guess: the bare forms, with their persons (not the second person singular, ἁλῷς, whose letters are ἅλως the threshing floor). */
const HALISKOMAI_SUBJUNCTIVE: Readonly<Record<string, readonly string[]>> = { αλω: ['1S', '3S'], αλωμεν: ['1P'], αλωτε: ['2P'], αλωσιν: ['3P'], αλωσι: ['3P'] };

/** The first aorist optative's endings after the stem's -σ- (-ξ-, -ψ-), in bare letters, with the person: the Attic -σαιμι, -σαις, -σειε(ν), -σαιμεν, -σαιτε and the Septuagint's Aeolic -σαισαν (Job.18:7); not -σειας and -σειαν, which end the names Ἀμασείας and Ἀμασείαν. */
const AORIST_OPTATIVE: ReadonlyArray<readonly [string, string]> = [
  ['αιμι', '1S'], ['αισ', '2S'], ['ειε', '3S'], ['ειεν', '3S'], ['αιμεν', '1P'], ['αιτε', '2P'], ['αιεν', '3P'], ['αισαν', '3P'],
];

/** The second aorist optative's endings after the aorist stem (-οιμι, -οις, -οι, -οιεν; the Aeolic -οισαν; the -οιη- forms: γνοίη), with the person. */
const SECOND_AORIST_OPTATIVE_O: ReadonlyArray<readonly [string, string]> = [
  ['οιμι', '1S'], ['οισ', '2S'], ['οι', '3S'], ['οιμεν', '1P'], ['οιτε', '2P'], ['οιεν', '3P'], ['οισαν', '3P'], ['οιην', '1S'], ['οιησ', '2S'], ['οιη', '3S'], ['οιημεν', '1P'], ['οιητε', '2P'], ['οιησαν', '3P'],
];
/** The second aorist optative of γινώσκω in -ῴην (γνῴην), after γν-. */
const SECOND_AORIST_OPTATIVE_W: ReadonlyArray<readonly [string, string]> = [['ωην', '1S'], ['ωησ', '2S'], ['ωη', '3S'], ['ωημεν', '1P'], ['ωητε', '2P'], ['ωησαν', '3P']];

/** The verbs (bare lemma, bare aorist stem, endings) whose second aorist optative the endings above give: SECOND_AORIST_STEMS' active verbs (not γίνομαι's, which is middle), ἐσθίω's φαγ- (φάγοισαν) and γινώσκω's γν-. */
const SECOND_AORIST_OPTATIVE_STEMS: ReadonlyArray<readonly [string, string, ReadonlyArray<readonly [string, string]>]> = [
  ...SECOND_AORIST_STEMS.filter(([lemma]) => lemma !== 'γινομαι').map(([lemma, stem]) => [lemma, stem, SECOND_AORIST_OPTATIVE_O] as const),
  ['εσθιω', 'φαγ', SECOND_AORIST_OPTATIVE_O],
  ['γινωσκω', 'γν', [...SECOND_AORIST_OPTATIVE_O, ...SECOND_AORIST_OPTATIVE_W]],
];

/** Whether a perfect stem (bare) is reduplicated: a consonant, ε and the stem's own consonant again (πεπορευ-, λελυ-, τεθεικ-, κεχωρισ-) after a prefix or at the start. */
function reduplicated(stem: string): boolean {
  const aspirated: Readonly<Record<string, string>> = { φ: 'π', χ: 'κ', θ: 'τ' };
  for (let i = 0; i + 2 < stem.length; i++) {
    const [c, e, next] = [stem[i], stem[i + 1], stem[i + 2]];
    if (e === 'ε' && !VOWEL_LETTERS.includes(c) && (c === next || aspirated[c] === next)) return true;
  }
  return false;
}

/** The first aorist stems with no -σ-, with the present's bare letters (ἤνεγκα of φέρω, εἶπα of λέγω). */
const FIRST_AORIST_WITHOUT_SIGMA: ReadonlyArray<readonly [string, string]> = [['ενεγκ', 'φερω'], ['ειπ', 'λεγω']];

/**
 * The verbs TBESG has whose first aorist active stem is `stem` (bare, with the -σ-, -ξ- or -ψ- the tense adds; the infinitive without its -αι, the optative without its ending; story mw-u2w5klk.498): a verb
 * whose present has another stem (IRREGULAR_STEMS: ἐξιλασ- is ἐξιλάσκομαι, ὀλεσ- ὄλλυμι, ἀπωσ- ἀπωθέω), a vowel verb (θηρευσ-, περιπατησ-), a dental (ἐλπισ-, ἐλπίζω) and a labial or guttural (ψ, ξ).
 */
function aoristActiveLemmas(stem: string, lexicon: Lexicon, middle = false): string[] {
  const mark = stem.slice(-1);
  const bares: string[] = [];
  // the first aorists whose stem has no -σ-: ἤνεγκα of φέρω, εἶπα of λέγω (ἐνέγκαισαν, εἴπαισαν)
  for (const [tail, present] of FIRST_AORIST_WITHOUT_SIGMA) {
    if (!stem.endsWith(tail)) continue;
    const prefix = stem.slice(0, -tail.length);
    for (const p of [prefix, ...['α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`)]) if (p || prefix === '') bares.push(...compoundBares(p, present));
  }
  if ((!'σξψ'.includes(mark) || stem.length < 2) && bares.length === 0) return [];
  const head = stem.slice(0, -1);
  bares.push(...irregularBares(stem));
  if (mark === 'σ') {
    if (VOWEL_LETTERS.includes(head.slice(-1))) bares.push(...passivePresentsRegular(head, true));
    // a stem in -η- that is another verb's (καταβοσκῆσαι of καταβόσκω), a liquid verb's or a nasal verb's (οἰκτειρῆσαι, ἐξαμαρτῆσαι: story mw-u2w5klk.527)
    bares.push(...irregularBares(head));
    if (head.endsWith('η') && head.length > 3) bares.push(...etaStemPresents(head.slice(0, -1)));
    // a dental or sibilant verb: ἐλπίζω, κατασπεύδω; a stem of one or two letters (Ἀσαί) is too short to be told
    if (head.length >= 3) for (const e of VOWEL_LETTERS.includes(head.slice(-1)) ? ['ζω', 'δω', 'τω', 'θω'] : ['ζω', 'δω', 'τω', 'θω', 'σσω', 'ττω']) bares.push(`${head}${e}`);
  } else if ('ξψ'.includes(mark)) {
    bares.push(...presentsOfFutureStem(stem));
    if (mark === 'ξ') bares.push(`${head}ζω`);
  }
  const lemmas: string[] = [];
  for (const bare of bares) {
    // a participle in -άμενος is a deponent's too (κτησάμενον is κτάομαι, ῥυσάμενον ῥύομαι): the same stems with -ομαι
    for (const spelled of middle && bare.endsWith('ω') ? [bare, `${bare.slice(0, -1)}ομαι`] : [bare]) {
      const lemma = verbOf(lexicon, spelled);
      if (lemma && !lemmas.includes(lemma)) lemmas.push(lemma);
    }
  }
  return lemmas;
}

/**
 * The readings of a form that a rule on the form itself gives and the layers' stem guess misses (story mw-u2w5klk.379: the Joel, Amos and Jonah batches had to guess ἐξῆρται, ἔκλαυσαν,
 * ἀνταποδίδοτε, ἀποδώσομαι, ἐπιβλέψομαι, ἀνέσχον, πονηρῶν, κατοικοῦσιν, ζῇν and ἀπῶσμαι). Each is a reading the form really has, never one a choice depends on; `paradigmReadings`' result is
 * added beside the candidates (see completeReadings). A verb is offered only when `lexicon` (TBESG) has it. `form` is in any spelling, `candidates` the word's, `drop` the junk the infinitive replaces.
 */
export function paradigmReadings(form: string, candidates: readonly WordCandidate[], tbesg: Lexicon, respelled = false): { add: Array<{ lemma: string; morph: string }>; drop: WordCandidate[] } {
  const lexicon = withLexiconLacks(tbesg);
  const bare = bareOf(form);
  const add: Array<{ lemma: string; morph: string }> = [];
  const offer = (lemma: string | undefined, morph: string): void => {
    if (lemma && !add.some((a) => a.lemma === lemma && a.morph === morph)) add.push({ lemma, morph });
  };
  const drop: WordCandidate[] = [];
  // 1. the perfect middle/passive of a verb in -αίρω: the stem is ἠρ-, the compound's prefix gives up its vowel (ἐξῆρται, ἀπῆρται, ἦρμαι)
  for (const [ending, person] of PERFECT_ENDINGS) {
    if (!bare.endsWith(`ηρ${ending}`)) continue;
    const lemma = verbOf(lexicon, `${bare.slice(0, -(2 + ending.length))}αιρω`);
    offer(lemma, `V-RPI-${person}`);
    offer(lemma, `V-RMI-${person}`);
  }
  // 2. the perfect middle/passive of a verb in -ωθέω, which takes ὠσ- (ἀπῶσμαι, ἐξῶσται, ἔωσμαι)
  for (const [ending, person] of PERFECT_ENDINGS) {
    if (!bare.endsWith(`ωσ${ending}`)) continue;
    const prefix = bare.slice(0, -(2 + ending.length));
    for (const lemma of new Set([verbOf(lexicon, `${prefix}ωθεω`), prefix === 'ε' ? verbOf(lexicon, 'ωθεω') : undefined])) {
      offer(lemma, `V-RPI-${person}`);
      offer(lemma, `V-RMI-${person}`);
    }
  }
  // 3. the aorist active of a verb in -αίω (κλαίω, καίω and their compounds): ἔκλαυσαν, ἔκαυσα, κατέκαυσαν; the stem has no iota in it
  for (const [ending, person] of AORIST_ENDINGS) {
    const m = new RegExp(`^(.*?)(κλ|κ)αυσ${ending}$`).exec(bare);
    if (!m || !m[1].endsWith('ε')) continue;
    const before = m[1].slice(0, -1);
    const prefixes = new Set([before, ...['α', 'ο', 'ε', 'ι'].map((v) => `${before}${v}`), before.endsWith('εξ') ? `${before.slice(0, -2)}εκ` : before]);
    for (const prefix of prefixes) offer(verbOf(lexicon, `${prefix}${m[2]}αιω`), `V-AAI-${person}`);
  }
  // 4. the infinitive of a verb in -άω (ζῆν, πεινῆν, διψῆν, τιμᾶν): the rules read -ῆν as a noun of a stem without it
  if (/(ην|αν)$/.test(bare)) {
    const lemma = verbOf(lexicon, `${bare.slice(0, -2)}αω`);
    if (lemma) {
      offer(lemma, 'V-PAN');
      drop.push(...candidates.filter((c) => c.via?.[0]?.startsWith('rule:') === true && bareOf(c.lemma) === bare.slice(0, -1) && /^[NA]-/.test(c.morph)));
    }
  }
  const verbs = [...new Set(candidates.filter((c) => c.morph.startsWith('V-')).map((c) => c.lemma))];
  for (const c of candidates) {
    const [, tail] = /^V-(.*)$/.exec(c.morph) ?? [];
    // 5. the indicative and the imperative of the present active second plural are one form (ἀνταποδίδοτε, λύετε)
    if (tail === 'PAI-2P' && bare.endsWith('τε')) offer(c.lemma, 'V-PAM-2P');
    if (tail === 'PAM-2P' && bare.endsWith('τε')) offer(c.lemma, 'V-PAI-2P');
    // 6. the first person singular and the third plural of a second aorist and an imperfect are one form (ἀνέσχον, ἔλυον)
    if ((tail === '2AAI-3P' || tail === 'IAI-3P') && /(ον|ουν|ων)$/.test(bare)) offer(c.lemma, `V-${tail.replace('3P', '1S')}`);
    if ((tail === '2AAI-1S' || tail === 'IAI-1S') && /(ον|ουν|ων)$/.test(bare)) offer(c.lemma, `V-${tail.replace('1S', '3P')}`);
    // 6b. the imperfect third plural of a verb in -έω or -όω that the Septuagint writes -ουσαν for -ουν (οἰκοδομοῦσαν, Neh.4:18#11; Psa.61:5#13 εὐλογοῦσαν) is the present participle's feminine accusative in letters (story mw-u2w5klk.803, .810)
    if (tail === 'PAP-ASF' && bare.endsWith('ουσαν') && /(εω|οω)$/.test(bareOf(c.lemma))) offer(c.lemma, 'V-IAI-3P');
    // 6c. the aorist imperative second plural of a compound is its aorist indicative without the augment too (ἐξαποστείλατε, Jer.41:16#20: Swete often prints a compound's aorist so); a simple verb's imperative has none
    // (λύσατε is only the imperative), and only the letters of a compound's prefix are read as one (story mw-u2w5klk.850)
    if (tail === 'AAM-2P' && bare.endsWith('ατε') && /^(αμφι|ανα|αντι|απο|δια|εισ|εκ|εξ|εν|επι|κατα|μετα|παρα|περι|προ|προσ|συν|υπερ|υπο)/.test(bareOf(c.lemma))) offer(c.lemma, 'V-AAI-2P');
    // 7. a dative plural participle of the present and the third plural of the present are one form (κατοικοῦσιν)
    if (/^PAP-DP[MN]$/.test(tail ?? '') && /(ουσιν|ουσι|ωσιν|ωσι|ασιν|ασι)$/.test(bare)) offer(c.lemma, 'V-PAI-3P');
    // 7b. and the third plural of the present is a dative plural participle's (ἐγγίζουσι, Eze.45:4#15: the masculine and the neuter; story mw-u2w5klk.775)
    // (a present: a form whose ending follows the future's -σ-, -ξ- or -ψ- (καλύψουσιν) is the future's, which has its own participle)
    const finite = /^([PF])AI-3P$/.exec(tail ?? '');
    if (finite && /(ουσιν|ουσι|ωσιν|ωσι|ασιν|ασι)$/.test(bare) && (finite[1] === 'F' || !/(?<!σ)[σξψ](ουσιν?|ωσιν?|ασιν?)$/.test(bare))) for (const gender of 'MN') offer(c.lemma, `V-${finite[1]}AP-DP${gender}`);
    // 8. an adjective's genitive plural is one form in all three genders (πονηρῶν)
    const gp = /^A-GP([MFN])$/.exec(c.morph);
    if (gp) for (const gender of 'MFN') if (gender !== gp[1]) offer(c.lemma, `A-GP${gender}`);
    // 8a. a middle or passive participle's genitive plural in -μενων is one form in all three genders (συστρεφομένων; story mw-u2w5klk.660); an active participle's feminine is another form (-ουσῶν)
    const pgp = /^V-(.*P)-GP([MFN])$/.exec(c.morph);
    if (pgp && /μενων$/.test(bare)) for (const gender of 'MFN') if (gender !== pgp[2]) offer(c.lemma, `V-${pgp[1]}-GP${gender}`);
    // 8b. the aorist passive's indicative and subjunctive are one form without accent and iota subscript (παροξύνθη, παροξυνθῇ; -θης, -θητε)
    for (const [ending, person] of PASSIVE_AORIST_ENDINGS) {
      if (!bare.endsWith(ending)) continue;
      if (tail === `APS-${person}`) offer(c.lemma, `V-API-${person}`);
      if (tail === `API-${person}`) offer(c.lemma, `V-APS-${person}`);
    }
  }
  // 9. the future middle of a verb the candidates read as a present: ἀποδώσομαι (-δίδωμι), ἐπιβλέψομαι (the stem takes -σ-, ψ, ξ)
  for (const lemma of verbs) {
    const letters = bareOf(lemma);
    const stems = letters.endsWith('διδωμι') ? [`${letters.slice(0, -6)}δωσ`] : letters.endsWith('ω') ? futureStems(letters.slice(0, -1)) : [];
    for (const stem of stems) for (const [ending, person] of FUTURE_ENDINGS) if (bare === `${stem}${ending}`) offer(lemma, `V-FMI-${person}`);
  }

  // 9b. the future of ἐμπίπτω and the other compounds of πίπτω is a deponent's in TAGNT (ἐμπεσοῦνται V-FDI) as well as the middle's Morpheus gives it (ἐμπεσοῦμαι, story mw-u2w5klk.775)
  for (const c of candidates) {
    const [, person] = /^V-FMI-(.*)$/.exec(c.morph) ?? [];
    if (person && bareOf(c.lemma).endsWith('πιπτω')) offer(c.lemma, `V-FDI-${person}`);
  }

  // 10. the perfect middle/passive participle of a verb TBESG has (κατακεκαλυμμένα, κεκαλυμμένος): the stem is the lemma's with its reduplication and its consonant joined to -μ- (καλυπτ- > καλυμμ-)
  for (const [ending, cases] of PERFECT_PARTICIPLE_ENDINGS) {
    if (!bare.endsWith(ending)) continue;
    for (const lemma of perfectParticipleLemmas(bare.slice(0, -ending.length), lexicon)) {
      // a deponent's perfect is N or P in TAGNT (πεπορευμένοι V-RNP-APM), not the middle that voicesOf gives its aorist (story mw-u2w5klk.450)
      for (const cng of cases) for (const voice of voicesOf('mp', 'R', lemma)) offer(lemma, `V-R${voice}P-${cng}`);
    }
    break;
  }
  // 10b. the middle and passive participle of the other tenses, from the verb (story mw-u2w5klk.775): the present (ὀλοφυρομένων, ἐπανιστανομένων), the first aorist (ῥυσάμενον), the future (κοινολογησόμενον) and the second aorist
  // of τίθημι and δίδωμι (μεταθέμενον); rule 8a gives the genitive plural's other genders from the one
  for (const [ending, cases] of PERFECT_PARTICIPLE_ENDINGS) {
    if (!bare.endsWith(ending)) continue;
    for (const { lemma, tense } of middleParticipleLemmas(bare.slice(0, -ending.length), lexicon)) {
      for (const cng of cases) for (const voice of tense === 'P' ? voicesOf('mp', 'P', lemma) : voicesOf('mid', tense, lemma)) offer(lemma, `V-${tense}${voice}P-${cng}`);
    }
    break;
  }
  // 10c. the perfect participle whose augment stands inside its prefix or lengthens its first vowel (παρηλλαγμένον, ηὐλογημένον, κατηραμένον) or whose stem has no reduplication (διεγνωσμένον, ἐπαπεσταλμένων), for a form
  // no rule above read as a perfect (story mw-u2w5klk.823): the stem as its verb writes it (`deaugmentedStems`), read as rule 10 reads a stem; a liquid stem is tried with its ablaut and its doubled λ (σταλ-, στελλ-)
  if (!add.some((a) => /^V-R.P-/.test(a.morph)) && !candidates.some((c) => c.morph.startsWith('V-R'))) {
    for (const [ending, cases] of PERFECT_PARTICIPLE_ENDINGS) {
      if (!bare.endsWith(ending)) continue;
      const whole = bare.slice(0, -ending.length);
      for (const stem of [whole, ...deaugmentedStems(whole)]) {
        const spellings = new Set([stem, ...(/[αε][λ]$/u.test(stem) ? [`${stem}λ`] : []), ...presentVowels(stem).flatMap((v) => (v.endsWith('λ') ? [v, `${v}λ`] : [v]))]);
        const lemmas = new Set<string>();
        for (const spelling of spellings) {
          if (stem !== whole) for (const lemma of perfectParticipleLemmas(spelling, lexicon)) lemmas.add(lemma);
          // a verb whose stem is not its present's (γνωσ- of γινώσκω, βλη- of βάλλω), with its reduplication taken off (περιβεβλημένων is περιβάλλω)
          for (const unreduplicated of [spelling, ...withoutReduplication(spelling)]) {
            for (const irregular of irregularBares(unreduplicated)) {
              const lemma = verbOf(lexicon, irregular);
              if (lemma) lemmas.add(lemma);
            }
          }
        }
        for (const lemma of lemmas) for (const cng of cases) for (const voice of voicesOf('mp', 'R', lemma)) offer(lemma, `V-R${voice}P-${cng}`);
      }
      break;
    }
  }
  // 11. the second aorist subjunctive of a verb whose aorist stem the rules cannot guess (φύγῃ, λάβῃ, ἴδῃ), with its compounds
  for (const [lemmaBare, stem] of SECOND_AORIST_STEMS) {
    for (const [ending, morphs] of SECOND_AORIST_SUBJUNCTIVE) {
      if (!bare.endsWith(`${stem}${ending}`)) continue;
      const prefix = bare.slice(0, -(stem.length + ending.length));
      if (prefix.length === 1) continue;
      const lemma = compoundOf(lexicon, prefix, lemmaBare);
      for (const morph of morphs) offer(lemma, morph);
    }
  }
  // 11b. the second aorist participle of such a verb (ἐπισχών, λαβών, ἐπιλαβόμενος, γενόμενος; story mw-u2w5klk.478), with its compounds: the active (not γίνομαι's, which has none) and the middle. A prefix that ends in
  // an ε is the augment of an indicative (ἐπέσχον), not a prefix.
  for (const [lemmaBare, stem] of SECOND_AORIST_STEMS) {
    for (const [middle, table] of [[false, SECOND_AORIST_PARTICIPLE_ACTIVE], [true, SECOND_AORIST_PARTICIPLE_MIDDLE]] as const) {
      if (!middle && lemmaBare === 'γινομαι') continue;
      for (const [ending, cases] of table) {
        if (!bare.endsWith(`${stem}${ending}`)) continue;
        const prefix = bare.slice(0, -(stem.length + ending.length));
        if (prefix.length === 1 || prefix.endsWith('ε')) continue;
        const lemma = compoundOf(lexicon, prefix, lemmaBare);
        if (!lemma) continue;
        for (const cng of cases) for (const voice of middle ? voicesOf('mid', 'A', lemma) : ['A']) offer(lemma, `V-2A${voice}P-${cng}`);
      }
    }
  }
  // 11c. the third plural in -οσαν (the -ον of the second aorist or the imperfect with the third person's -σαν) of a verb whose stem the rules cannot guess, in a compound too (story mw-u2w5klk.539)
  for (const r of osanReadings(bare, lexicon)) offer(r.lemma, r.morph);
  // 11d. the second aorist subjunctive of τίθημι, ἵστημι, δίδωμι, γινώσκω and βαίνω, whose stem is one consonant (θῶσιν, ὑποστῶσιν, καταγνῶσιν, παραβῶσιν; story mw-u2w5klk.939) with its prefix: the ending's vowel is circumflexed
  const circumflexed = form.normalize('NFD').replace(/[\u0300\u0301\u0308\u0313\u0314\u0345]/gu, '');
  for (const [lemmaBare, stem] of ATHEMATIC_AORIST_STEMS) {
    for (const [ending, morphs] of SECOND_AORIST_SUBJUNCTIVE) {
      if (!bare.endsWith(`${stem}${ending}`) || !circumflexed.endsWith(`${ending[0]}\u0342${ending.slice(1)}`)) continue;
      const prefix = bare.slice(0, -(stem.length + ending.length));
      if (!prefixChain(prefix) || (prefix === '' && lemmaBare === 'διδωμι')) continue;
      for (const p of prefix ? ['', 'α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`) : ['']) {
        for (const joined of compoundBares(p, lemmaBare)) for (const morph of morphs) offer(verbOf(lexicon, joined), morph);
      }
    }
  }
  // 12. the first aorist middle imperative second plural of a verb in -ομαι (ἐπιμαρτύρασθε)
  if (bare.endsWith('ασθε')) offer(verbOf(lexicon, `${bare.slice(0, -4)}ομαι`), 'V-AMM-2P');
  // 13. the future passive of a verb TBESG has (story mw-u2w5klk.414): the second future (-ήσομαι, ἀποστραφήσομαι, διαρπαγήσονται; TAGNT's V-2FPI) beside the first (-θήσομαι, V-FPI), from the aorist passive's stem;
  // a verb whose present has another stem (ὀφθήσεται, ληφθήσεται, ἐπιτεθήσεται, ἐκχυθήσεται: IRREGULAR_STEMS, story mw-u2w5klk.498) and a deponent, which has the passive deponent beside (ἐπισκεφθήσεται, V-FOI)
  for (const [ending, person] of FUTURE_ENDINGS) {
    for (const [mark, first] of [['θησ', true], ['ησ', false]] as const) {
      if (!bare.endsWith(`${mark}${ending}`)) continue;
      const stem = bare.slice(0, -(mark.length + ending.length));
      if (!first && stem.endsWith('θ')) continue;
      for (const spelling of new Set([stem, assimilatedStart(stem) ?? stem])) {
        for (const present of passivePresents(spelling, first)) {
          // the future passive of a deponent, where the verb has no active present (V-FOI beside V-FPI): κτηθήσονται, ἐπισκεφθήσεται, and the second future ἐπισκεπήσεται
          for (const lemma of new Set([verbOf(lexicon, present) ?? (present.endsWith('ω') ? verbOf(lexicon, `${present.slice(0, -1)}ομαι`) : undefined)])) {
            if (!lemma) continue;
            for (const voice of voicesOf('pass', 'F', lemma)) {
              offer(lemma, `V-F${voice}I-${person}`);
              if (!first) offer(lemma, `V-2F${voice}I-${person}`);
            }
          }
        }
      }
    }
  }
  // 13a. the contracted future of χαίρω and its compounds (χαροῦνται, ἐπιχαροῦνται; story mw-u2w5klk.902): Morpheus gives only the middle (V-FMI), TAGNT codes it the second future passive (V-2FPI),
  // as it does χαρήσεται (rule 13); the stem is the second aorist passive's χαρ-, so a verb in -αίρω of another stem (ἐξαρῶ, ἀρεῖται) is not read
  for (const [ending, person] of CONTRACTED_FUTURE_ENDINGS) {
    if (!bare.endsWith(`χαρ${ending}`)) continue;
    const lemma = verbOf(lexicon, `${bare.slice(0, -(2 + ending.length))}αιρω`);
    if (lemma) for (const voice of voicesOf('pass', 'F', lemma)) offer(lemma, `V-2F${voice}I-${person}`);
  }
  // 13c. the contracted future of a liquid verb and of the verbs whose future has no -σ- (story mw-u2w5klk.944): φαίνω's φανοῦνται, ἐπιφανοῦμαι, ἀναφανεῖται (TAGNT codes φανεῖται V-FDI, 1Pe.4:18, the middle V-FMI is Morpheus's;
  // φανήσεται, V-2FPI, is rule 13's), a liquid verb's (λυμανεῖται, μενοῦνται), an Attic future in -ίζω (καθιοῦνται, λογιεῖται) and πίπτω, τρέχω, ὄμνυμι and ἅλλομαι (διαπεσεῖται, διαδραμοῦνται, ὀμοῦνται, ὑπεραλοῦνται)
  for (const [ending, person] of CONTRACTED_FUTURE_ENDINGS) {
    if (!bare.endsWith(ending)) continue;
    const stem = bare.slice(0, -ending.length);
    const presents = new Set<string>();
    if (/[νρλμ]$/u.test(stem) && stem.length > 2) for (const v of presentVowels(stem)) presents.add(`${v}ω`).add(`${v}ομαι`);
    if (stem.endsWith('αν')) presents.add(`${stem.slice(0, -2)}αινω`).add(`${stem.slice(0, -2)}αινομαι`);
    if (stem.endsWith('ι') && stem.length > 3) presents.add(`${stem}ζω`);
    for (const [tail, base] of CONTRACTED_FUTURE_STEMS) {
      if (!stem.endsWith(tail)) continue;
      const prefix = stem.slice(0, -tail.length);
      if (!prefixChain(prefix) || (prefix === '' && tail.length < 3 && base !== 'ομνυμι')) continue;
      for (const p of prefix ? ['', 'α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`) : ['']) for (const joined of compoundBares(p, base)) presents.add(joined);
    }
    for (const present of presents) {
      const lemma = verbOf(lexicon, present) ?? (present.endsWith('ω') ? verbOf(lexicon, `${present.slice(0, -1)}ομαι`) : undefined);
      if (!lemma) continue;
      offer(lemma, `V-FMI-${person}`);
      // TAGNT's deponent future: the verb's own (πίπτω: rule 9b) or φαίνω's (φανεῖται, V-FDI)
      if (/(φαιν|πιπτ)[ωο]/u.test(bareOf(lemma)) || /μαι$/.test(lemma)) offer(lemma, `V-FDI-${person}`);
    }
  }
  // 13b. the middle future of a vowel verb (συναριθμήσεται, ποιήσομαι), of a contract deponent (κτήσονται, ἐξηγήσονται) and of a verb in -ημι or -βαίνω (προήσεται, ἀφήσονται, ἀναστήσεται, ἐκστήσονται,
  // ὑποστήσεται, προσθήσεσθε, ἐπιβήσονται) from the stem before -ησ- (stories mw-u2w5klk.470, .498); the compound's prefix gives up its vowel or aspirates its consonant (ὑφίστημι)
  for (const [ending, person] of FUTURE_ENDINGS) {
    if (!bare.endsWith(`ησ${ending}`)) continue;
    const stem = bare.slice(0, -(2 + ending.length));
    if (!stem) continue;
    const middle = (lemma: string | undefined): void => {
      if (lemma) for (const voice of voicesOf('mid', 'F', lemma)) offer(lemma, `V-F${voice}I-${person}`);
    };
    for (const e of ['εω', 'αω', 'οω', 'εομαι', 'αομαι', 'οομαι']) middle(verbOf(lexicon, `${stem}${e}`));
    for (const joined of compoundBares(stem, 'ιημι')) middle(verbOf(lexicon, joined));
    // a verb in -ημαι whose future has the stem's -ησ- (ἐνκαθήσονται is ἐγκάθημαι), and a nasal verb's (ἁμαρτήσεται): story mw-u2w5klk.527
    for (const spelling of new Set([stem, assimilatedStart(stem) ?? stem])) {
      middle(verbOf(lexicon, `${spelling}ημαι`));
      middle(verbOf(lexicon, `${spelling}ομαι`));
      for (const present of etaStemPresents(spelling, true)) middle(verbOf(lexicon, present));
    }
    // the future of λανθάνω and its compounds, whose stem is λη- (λήσεται, ἐπιλήσομαι)
    if (stem.endsWith('λ')) for (const present of compoundBares(stem.slice(0, -1), 'λανθανω')) middle(verbOf(lexicon, present) ?? verbOf(lexicon, `${present.slice(0, -1)}ομαι`));
    // the future perfect of καλέω, which has no code of its own: κεκλήσεται is read as the future passive (story mw-u2w5klk.527)
    if (stem.endsWith('κεκλ')) {
      const lemma = compoundOf(lexicon, stem.slice(0, -4), 'καλεω');
      if (lemma) for (const voice of voicesOf('pass', 'F', lemma)) offer(lemma, `V-F${voice}I-${person}`);
    }
    if (stem.length > 2 && stem.endsWith('στ')) for (const joined of compoundBares(stem.slice(0, -2), 'ιστημι')) middle(verbOf(lexicon, joined));
    if (stem.length > 1 && stem.endsWith('θ')) for (const joined of compoundBares(stem.slice(0, -1), 'τιθημι')) middle(verbOf(lexicon, joined));
    if (stem.length > 1 && stem.endsWith('β')) for (const joined of compoundBares(stem.slice(0, -1), 'βαινω')) middle(verbOf(lexicon, joined));
  }
  // 14. the future of a verb in -ήκω, -πτω and the like (ἐπανήξει, ἥξω): the tense stem in -ξ- or -ψ- is the present's guttural or labial, active and middle
  for (const [ending, person] of FUTURE_ACTIVE_ENDINGS) {
    if (!bare.endsWith(ending)) continue;
    for (const present of presentsOfFutureStem(bare.slice(0, -ending.length))) offer(verbOf(lexicon, present), `V-FAI-${person}`);
  }
  for (const [ending, person] of FUTURE_ENDINGS) {
    if (!bare.endsWith(ending)) continue;
    for (const present of presentsOfFutureStem(bare.slice(0, -ending.length))) offer(verbOf(lexicon, present), `V-FMI-${person}`);
  }
  // 15. the nominals' endings (nominalEndingReadings: the dative plural of the third declension, the accusative of a noun in -σις, the plural of a comparative)
  nominalEndingReadings(bare, lexicon, offer, candidates.length === 0 ? form : undefined);
  // 16. the second aorist imperative of a verb whose aorist stem the rules cannot guess (ἐκλιπέτωσαν, φύγετε, φυγοῦ): the listed stems, and the stem with its ι or υ the present's ει or ευ (λιπ-/λειπ-, φυγ-/φευγ-)
  for (const [ending, morph] of SECOND_AORIST_IMPERATIVE) {
    if (!bare.endsWith(ending)) continue;
    const stem = bare.slice(0, -ending.length);
    for (const [lemmaBare, aorist] of SECOND_AORIST_STEMS) {
      if (!stem.endsWith(aorist)) continue;
      const prefix = stem.slice(0, -aorist.length);
      if (prefix.length !== 1) offer(compoundOf(lexicon, prefix, lemmaBare), morph);
    }
    const diphthong = stem.replace(/([ιυ])([^αειουηω]*)$/, (_, v: string, rest: string) => `${v === 'ι' ? 'ει' : 'ευ'}${rest}`);
    if (diphthong !== stem && /[ιυ][^αειουηω]*$/.test(stem) && !/[ε][ιυ][^αειουηω]*$/.test(stem)) offer(verbOf(lexicon, `${diphthong}ω`), morph);
  }
  // 16b. ἐπίσχες: the second aorist imperative of ἔχω's compounds in -ές; a prefix that ends in an ε is the augment of the indicative (ἐπέσχες)
  if (bare.endsWith('εσ')) {
    const stem = bare.slice(0, -2);
    for (const aorist of SECOND_AORIST_IMPERATIVE_ES) {
      if (!stem.endsWith(aorist)) continue;
      const prefix = stem.slice(0, -aorist.length);
      if (prefix.length === 1 || prefix.endsWith('ε')) continue;
      for (const [lemmaBare, stemOf] of SECOND_AORIST_STEMS) if (stemOf === aorist) offer(compoundOf(lexicon, prefix, lemmaBare), 'V-2AAM-2S');
    }
  }
  // 16c. the second aorist imperative of φέρω, ἤνεγκον (ἐνέγκετε, Neh.8:15#21; the compounds ἐξενέγκετε, ἀπενέγκετε), TAGNT's V-2AAM (story mw-u2w5klk.812)
  for (const [ending, morph] of SECOND_AORIST_IMPERATIVE) {
    if (!bare.endsWith(`ενεγκ${ending}`)) continue;
    const prefix = bare.slice(0, -(5 + ending.length));
    if (!prefixChain(prefix)) continue;
    for (const p of prefix ? ['', 'α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`) : ['']) for (const joined of compoundBares(p, 'φερω')) offer(verbOf(lexicon, joined), morph);
  }
  // 16d. the second aorist middle infinitive of δίδωμι and τίθημι (ἀποδόσθαι, Neh.10:31#16; ἐπιθέσθαι)
  for (const [lemmaBare, stem] of [['διδωμι', 'δο'], ['τιθημι', 'θε']] as const) {
    if (!bare.endsWith(`${stem}σθαι`)) continue;
    const prefix = bare.slice(0, -(stem.length + 4));
    if (!prefixChain(prefix)) continue;
    for (const p of prefix ? ['', 'α', 'ο', 'ι', 'ε'].map((v) => `${prefix}${v}`) : ['']) for (const joined of compoundBares(p, lemmaBare)) offer(verbOf(lexicon, joined), 'V-2AMN');
  }
  // 17. the aorist middle imperative second person singular is the first aorist infinitive's form (ἐγκλοιῶσαι, λῦσαι): each beside the other
  for (const c of candidates) {
    const [, tail] = /^V-(.*)$/.exec(c.morph) ?? [];
    if (tail === 'AAN' && bare.endsWith('αι')) offer(c.lemma, 'V-AMM-2S');
    if (tail === 'AMM-2S' && bare.endsWith('αι')) offer(c.lemma, 'V-AAN');
  }
  // 18. the augmented compound (story mw-u2w5klk.449): the aorist of a contract verb whose augment stands inside its prefix and before its own vowel (παρηνώχλησάς and ἠνωχλήθην are παρενοχλέω and ἐνοχλέω, not an ἀνά-ὀχλέω)
  const index = augmentIndex(lexicon);
  for (const [contract, endings] of Object.entries(CONTRACT_AORISTS)) {
    for (const [ending, morph] of endings) {
      if (!bare.endsWith(ending)) continue;
      for (const lemma of index.get(`${contract}|${bare.slice(0, -ending.length)}`) ?? []) offer(lemma, morph);
    }
  }
  // 18b. the imperfect third plural of a contract verb with its augment, in -οῦσαν (-έω, -όω) or -ῶσαν (-άω): ἠνομοῦσαν, ἐγεννῶσαν, ἐθυμιῶσαν (story mw-u2w5klk.803, the sweep of .810; the augmentless -ουσαν is rule 6b's)
  for (const [contract, ending] of [['ε', 'ουσαν'], ['ο', 'ουσαν'], ['α', 'ωσαν']] as const) {
    if (!bare.endsWith(ending)) continue;
    for (const lemma of index.get(`${contract}|${bare.slice(0, -ending.length)}`) ?? []) offer(lemma, 'V-IAI-3P');
  }
  // 19. the first aorist subjunctive of a liquid verb in -αίνω, whose stem has no iota (ὑφάνῃς, σημάνῃ)
  for (const [ending, person] of LIQUID_SUBJUNCTIVE) {
    if (!bare.endsWith(ending)) continue;
    const stem = bare.slice(0, -ending.length);
    if (stem.length > 2 && stem.endsWith('αν')) offer(verbOf(lexicon, `${stem.slice(0, -2)}αινω`), `V-AAS-${person}`);
  }
  // 19b. the second aorist passive subjunctive of a liquid verb in -αίνω, -αίρω (or -αίνομαι, -αίρομαι), whose stem has no iota and whose circumflex stands on the plural ending (ἀπομανῶσιν of ἀπομαίνομαι, ἐπιχαρῶσίν of
  // ἐπιχαίρω; story mw-u2w5klk.937): the active's accent stands on the stem (ἐκφάνωσιν, rule 19), so a form with no circumflex on its ending is not read
  const circumflexOnly = form.normalize('NFD').replace(/[\u0300\u0301\u0308\u0313\u0314\u0345]/gu, '');
  // only the plural endings: a circumflexed -ῶ or -ῇ is as often a future (ἐξαρῶ), a dative (καθαρῷ) or an adjective (Ἐπιφανῆ)
  for (const [ending, person] of LIQUID_SUBJUNCTIVE) {
    if (!['ωσιν', 'ωσι', 'ωμεν'].includes(ending) || !bare.endsWith(ending) || !circumflexOnly.endsWith(`${ending[0]}\u0342${ending.slice(1)}`)) continue;
    const stem = bare.slice(0, -ending.length);
    if (stem.length <= 2 || !/α[νρ]$/u.test(stem)) continue;
    const iota = `${stem.slice(0, -1)}ι${stem.slice(-1)}`;
    for (const verb of [`${iota}ω`, `${iota}ομαι`]) offer(verbOf(lexicon, verb), `V-2APS-${person}`);
  }
  // 19c. the aorist passive subjunctive in -ῶσιν, -ῶσι and -ῶμεν of a verb the rules cannot read: the first (-θῶσιν: ὀσφρανθῶσιν, φυλαχθῶσιν) and the second, whose stem is the verb's own consonant (κατασφαγῶσιν of κατασφάζω,
  // ταφῶσιν of θάπτω, ῥαγῶσιν of ῥήγνυμι, κατακρυβῶσιν, κατορυγῶσιν, σαπῶσιν; story mw-u2w5klk.939), from the passive stem as rule 13 reads it; the circumflex on the ending is what tells it from a present's or a first aorist active's
  for (const [ending, person] of LIQUID_SUBJUNCTIVE) {
    if (!['ωσιν', 'ωσι', 'ωμεν'].includes(ending) || !bare.endsWith(ending) || !circumflexOnly.endsWith(`${ending[0]}\u0342${ending.slice(1)}`)) continue;
    const stem = bare.slice(0, -ending.length);
    for (const [first, passiveStem] of [[true, stem.endsWith('θ') ? stem.slice(0, -1) : ''], [false, stem]] as const) {
      // a second aorist stem of two letters is no verb's (ἀνῶμεν is no ἄνω's), and a parsing Morpheus gives is its own: a lemma TBESG lacks (συνέψω, ἐγκυλίνδω) that it names is hidden by a real lemma's of the same parsing
      if (passiveStem.length < (first ? 2 : 3) || (!first && stem.endsWith('θ'))) continue;
      for (const spelling of new Set([passiveStem, assimilatedStart(passiveStem) ?? passiveStem])) {
        for (const present of passivePresents(spelling, first)) {
          const lemma = verbOf(lexicon, present) ?? (present.endsWith('ω') ? verbOf(lexicon, `${present.slice(0, -1)}ομαι`) : undefined);
          if (!lemma) continue;
          for (const voice of voicesOf('pass', 'A', lemma)) {
            const morph = `V-${first ? '' : '2'}A${voice}S-${person}`;
            if (!candidates.some((c) => c.source === 'morpheus' && c.morph.replace('V-2A', 'V-A') === morph.replace('V-2A', 'V-A'))) offer(lemma, morph);
          }
        }
      }
    }
  }
  // 19d. the first aorist active subjunctive in the plural (στίλψωσιν, περιστήσωσιν): the verbs whose first aorist stem the form's is (`aoristActiveLemmas`, as the infinitive's, rule 25), for a form no rule above read
  if (add.length === 0 && candidates.length === 0) {
    for (const [ending, person] of [['ωσιν', '3P'], ['ωσι', '3P'], ['ωμεν', '1P'], ['ητε', '2P']] as const) {
      if (!bare.endsWith(ending)) continue;
      for (const lemma of aoristActiveLemmas(bare.slice(0, -ending.length), lexicon)) offer(lemma, `V-AAS-${person}`);
    }
  }
  // 19e. the present subjunctive in -ῶσιν, -ῶσι and -ῶμεν of a contracted verb (συνποιῶσιν of συμποιέω, ἐπιπροσθῶσιν of ἐπιπροσθέω; story mw-u2w5klk.956), for a form no rule above read and the layers gave no candidate: the circumflex on the ending
  // is the contraction (a first aorist's -σωσιν and a liquid's -νωσιν stand on the stem), the verb is the stem with -έω, -άω or -όω in the lexicon (a stem in -ν- before π, β, φ, ψ, μ, κ, γ, χ, ξ, λ, ρ is read assimilated, as rule 24 does), and a verb in -άω has
  // the present indicative and its dative plural participle in the same letters (διεραυνῶσιν)
  if (add.length === 0 && candidates.length === 0) {
    for (const [ending, person] of LIQUID_SUBJUNCTIVE) {
      if (!['ωσιν', 'ωσι', 'ωμεν'].includes(ending) || !bare.endsWith(ending) || !circumflexOnly.endsWith(`${ending[0]}\u0342${ending.slice(1)}`)) continue;
      const stem = bare.slice(0, -ending.length);
      if (stem.length < 3) continue;
      for (const spelling of new Set([stem, assimilatedStart(stem) ?? stem])) {
        for (const contract of ['ε', 'α', 'ο']) {
          const lemma = verbOf(lexicon, `${spelling}${contract}ω`);
          if (!lemma) continue;
          offer(lemma, `V-PAS-${person}`);
          if (contract === 'α' && person === '3P') {
            offer(lemma, 'V-PAI-3P');
            for (const gender of 'MN') offer(lemma, `V-PAP-DP${gender}`);
          }
        }
      }
    }
  }
  // 20. ὅδε, which the rules read as another word (ἥδε as ᾄδω): the demonstrative's own forms
  if (HODE_FORMS[bare] && lexicon.get('οδε')?.some((e) => e.lemma === 'ὅδε')) for (const cng of HODE_FORMS[bare]) offer('ὅδε', `D-${cng}`);
  // 21. the first aorist infinitive of a verb in -αύσκω (διαφῶσαι is διαφαύσκω; the aorist middle imperative has the same form), where Morpheus reads a compound of ἁφάω
  if (bare.endsWith('ωσαι') && bare.length > 5) {
    const lemma = verbOf(lexicon, `${bare.slice(0, -4)}αυσκω`);
    offer(lemma, 'V-AAN');
    offer(lemma, 'V-AMM-2S');
  }
  // 22. the aorist subjunctive of ἁλίσκομαι (ἁλῷ, Pro.6:30), which the rules read as ἀλέω
  for (const person of HALISKOMAI_SUBJUNCTIVE[bare] ?? []) offer(verbOf(lexicon, 'αλισκομαι'), `V-2AAS-${person}`);
  // 23. the genitive plural of a third-declension noun in -ήν (φρενῶν is φρήν, ποιμένων ποιμήν): the stem's -εν- is the nominative's -ην
  if (bare.endsWith('ων') && bare.length > 5 && bare.slice(0, -2).endsWith('εν')) {
    for (const entry of lexicon.get(`${bare.slice(0, -4)}ην`) ?? []) {
      const gender = /N-([MFN])/.exec(entry.pos)?.[1];
      if (gender) offer(entry.lemma, `N-GP${gender}`);
    }
  }
  // 24. the aorist passive and the future passive of λαμβάνω and its compounds, in the Septuagint's λημφθ- (story mw-u2w5klk.439: ἐλήμφθη, λημφθῆναι, συλλημφθήσεται, ἀνελήμφθη, παραλημφθείς)
  const lemphth = bare.indexOf('λημφθ');
  if (lemphth >= 0) {
    const rest = bare.slice(lemphth + 5);
    const morphs: string[] = (LEMPHTH_ENDINGS.find(([ending]) => ending === rest)?.[1] ?? []).slice();
    for (const [ending, person] of FUTURE_ENDINGS) if (rest === `ησ${ending}`) morphs.push(`V-FPI-${person}`);
    if (morphs.length) {
      const before = bare.slice(0, lemphth);
      const lemmas = new Set(lemphthPrefixes(before).map((p) => (p === '' ? verbOf(lexicon, 'λαμβανω') : compoundOf(lexicon, p, 'λαμβανω'))));
      for (const lemma of lemmas) for (const morph of morphs) offer(lemma, morph);
    }
  }
  // 24b. the future of λαμβάνω and its compounds in the Septuagint's λημψ- (ἐπιλήμψονται, Zec.14:13#13; the participle ἀντιλημψόμενος, λημψόμενος): the middle, and the deponent TAGNT codes λήμψομαι (story mw-u2w5klk.909)
  const lempsi = bare.indexOf('λημψ');
  if (lempsi >= 0) {
    const rest = bare.slice(lempsi + 4);
    const morphs: string[] = [];
    for (const [ending, person] of FUTURE_ENDINGS) if (rest === ending) morphs.push(`V-FMI-${person}`, `V-FDI-${person}`);
    for (const [ending, cases] of SECOND_AORIST_PARTICIPLE_MIDDLE) if (rest === ending) for (const cng of cases) morphs.push(`V-FMP-${cng}`, `V-FDP-${cng}`);
    if (morphs.length) {
      for (const p of lemphthPrefixes(bare.slice(0, lempsi))) {
        const base = p === '' ? 'λαμβανω' : undefined;
        const lemma = base ? verbOf(lexicon, base) : compoundOf(lexicon, p, 'λαμβανω') ?? verbOf(lexicon, `${p}λαμβανομαι`);
        for (const morph of morphs) offer(lemma, morph);
      }
    }
  }
  // 25. the first aorist active infinitive in -σαι, -ξαι, -ψαι (ἐξίλασαι, περιπατῆσαι, θηρεῦσαι) and its liquid verbs' in -λαι, -ραι, -ναι (σφάλαι), with the middle imperative second person singular of the same
  // form beside it (story mw-u2w5klk.472, .498); and the perfect middle second person singular in -σαι (πεπόρευσαι), which the rules read as neither
  const infinitive = /^(.*(?:[σξψ]|ενεγκ|ειπ))αι$/.exec(bare);
  if (infinitive) {
    for (const lemma of aoristActiveLemmas(infinitive[1], lexicon)) {
      offer(lemma, 'V-AAN');
      offer(lemma, 'V-AMM-2S');
    }
  }
  const liquid = /^(.{3,})([λρν])αι$/.exec(bare);
  if (liquid) {
    const [, head, mark] = liquid;
    const presents = [`${head}${mark}ω`, ...(mark === 'λ' ? [`${head}λλω`] : []), ...(mark === 'ν' && head.endsWith('αν') ? [`${head.slice(0, -2)}αινω`] : [])];
    for (const lemma of new Set(presents.map((present) => verbOf(lexicon, present)))) {
      offer(lemma, 'V-AAN');
      offer(lemma, 'V-AMM-2S');
    }
  }
  if (bare.endsWith('σαι') && bare.length > 6 && reduplicated(bare.slice(0, -3))) {
    // a dental stem's -σ- is the perfect's own (κεκόμισαι is κομίζω: κεκομισ-), so the stem is tried with it too (story mw-u2w5klk.527)
    const stems = [bare.slice(0, -3), ...(bare.slice(0, -3).endsWith('ι') ? [bare.slice(0, -2)] : [])];
    for (const lemma of new Set(stems.flatMap((s) => perfectParticipleLemmas(s, lexicon)))) for (const voice of voicesOf('mp', 'R', lemma)) offer(lemma, `V-R${voice}I-2S`);
  }
  // 25b. the perfect middle second person singular of a contract verb whose stem is lengthened, not reduplicated (ᾔτησαι is αἰτέω, ἐξῄρησαι ἐξαιρέω; story mw-u2w5klk.527)
  for (const [contract, long] of [['ε', 'η'], ['α', 'η'], ['ο', 'ω']]) {
    if (!bare.endsWith(`${long}σαι`)) continue;
    for (const lemma of augmentIndex(lexicon).get(`${contract}|${bare.slice(0, -(long.length + 3))}`) ?? []) for (const voice of voicesOf('mp', 'R', lemma)) offer(lemma, `V-R${voice}I-2S`);
  }
  // 25c. the aorist passive participle, feminine (ἀφορισθεῖσαι, καταλειφθεῖσαι), from the aorist passive's stem (story mw-u2w5klk.527)
  for (const [ending, cng] of AORIST_PASSIVE_PARTICIPLE_FEMININE) {
    if (!bare.endsWith(`θεισ${ending}`)) continue;
    const stem = bare.slice(0, -(4 + ending.length));
    if (stem.length < 2) continue;
    for (const present of passivePresents(stem, true)) {
      const lemma = verbOf(lexicon, present) ?? (present.endsWith('ω') ? verbOf(lexicon, `${present.slice(0, -1)}ομαι`) : undefined);
      if (lemma) for (const voice of voicesOf('pass', 'A', lemma)) offer(lemma, `V-A${voice}P-${cng}`);
    }
  }
  // 26. the optative of the first aorist (θηρεύσαισαν, ὀλέσαισαν, περιπατήσαισαν: the Septuagint's Aeolic -σαισαν; ἀπώσειεν: -σειεν) and of the second aorist (ἴδοισαν, ἔλθοισαν, γνοίη, γνῴην) (story mw-u2w5klk.475, .498)
  for (const [ending, person] of AORIST_OPTATIVE) {
    if (!bare.endsWith(ending)) continue;
    for (const lemma of aoristActiveLemmas(bare.slice(0, -ending.length), lexicon)) offer(lemma, `V-AAO-${person}`);
  }
  for (const [lemmaBare, stem, endings] of SECOND_AORIST_OPTATIVE_STEMS) {
    for (const [ending, person] of endings) {
      if (!bare.endsWith(`${stem}${ending}`)) continue;
      const prefix = bare.slice(0, -(stem.length + ending.length));
      if (prefix.length === 1) continue;
      offer(compoundOf(lexicon, prefix, lemmaBare), `V-2AAO-${person}`);
    }
  }
  // 26b. the present middle or passive third person of a verb in -έω or -όω (ἀφηγεῖται of ἀφηγέομαι, συνομολογεῖται; the third plural -οῦνται), for a form no rule above and no layer read (story mw-u2w5klk.946)
  if (!respelled && candidates.length === 0 && add.length === 0) {
    for (const [ending, person, contracts] of [['ειται', '3S', ['ε']], ['ουνται', '3P', ['ε', 'ο']]] as const) {
      if (!bare.endsWith(ending) || bare.length < 6) continue;
      const stem = bare.slice(0, -ending.length);
      for (const contract of contracts) {
        for (const present of [`${stem}${contract}ω`, `${stem}${contract}ομαι`]) {
          const lemma = verbOf(lexicon, present);
          if (lemma) for (const voice of voicesOf('mp', 'P', lemma)) offer(lemma, `V-P${voice}I-${person}`);
        }
      }
    }
  }
  // 27. a verb the Septuagint spells without its ν before a dental (συνατήσεται for συναντήσεται, Ecc.9:11#38): a form with no reading at all is tried with the ν back before each dental that follows a vowel in its stem, and the verb readings
  // of that spelling are the form's (story mw-u2w5klk.775)
  if (!respelled && candidates.length === 0 && bare.length >= 6) {
    for (let i = 2; i <= bare.length - 4; i++) {
      if (!'τδθ'.includes(bare[i]) || !'αεηιουω'.includes(bare[i - 1])) continue;
      const spelled = `${bare.slice(0, i)}ν${bare.slice(i)}`;
      for (const r of paradigmReadings(spelled, [], tbesg, true).add) if (r.morph.startsWith('V-')) offer(r.lemma, r.morph);
    }
  }
  // 28. a noun in -ωσις TBESG lacks (στοιχείωσιν, 2Ma.7:22#21), the last rule, for a word no rule above read: a form in -ωσιν is a verb's subjunctive as often, and the verb's rules (second aorists: φύγωσιν) and
  // the dative plural of another noun (αἰχμάλωσιν) read it first. It is no verb's when its ω has no accent (an aorist passive's or second aorist's is -θῶσιν, -γῶσιν), the letter before is no σ, ξ or ψ (an
  // aorist's -σωσιν) or a liquid verb's -ανωσιν, -ηνωσιν (ἐκφάνωσιν, Sir.38:33#18, of ἐκφαίνω), and TBESG has no verb of the form without its -σιν (λύωσιν is λύω's); story mw-u2w5klk.858
  if (!respelled && candidates.length === 0 && add.length === 0 && /ωσιν$/.test(bare) && bare.length > 6 && !isCapital(form) && form.normalize('NFC').endsWith('ν')) {
    const nfd = form.normalize('NFD');
    const verbs = lexicon.get(bare.slice(0, -3)) ?? [];
    if (!/ω[\u0300\u0301\u0342]/u.test(nfd) && !/[σξψ]ωσιν$/.test(bare) && !/[αη]νωσιν$/.test(bare) && !lexicon.has(`${bare.slice(0, -1)}σ`) && !verbs.some((e) => /(^|[ /])G:V\b/.test(e.pos))) {
      offer(`${withoutEncliticAccent(form.normalize('NFC').slice(0, -1))}ς`, 'N-ASF');
    }
  }
  // 29. a verb Swete prints with ξ for its ζ (ξωογονήσωσιν, 2Ki.7:4#32: ζωογονέω): a form that starts ξω- and has no reading is read with ζω-, the verb readings of that spelling are the form's; no Greek word starts ξω- but this misprint (story mw-u2w5klk.956)
  if (!respelled && candidates.length === 0 && add.length === 0 && bare.startsWith('ξω') && bare.length >= 6) {
    for (const r of paradigmReadings(`ζ${bare.slice(1)}`, [], tbesg, true).add) if (r.morph.startsWith('V-')) offer(r.lemma, r.morph);
  }
  // 30. the second aorist indicative and infinitive and the second perfect of a compound of a verb whose stem the rules cannot guess (ἐγκατέλιπον, ἐγκαταλιπεῖν, ἐγκαταλέλοιπα), for a form no rule above and no layer read:
  // the New Testament has few of them and the ending rules cannot tell the stem (story mw-u2w5klk.957)
  if (candidates.length === 0 && add.length === 0) {
    for (const r of secondStemReadings(form, lexicon)) offer(r.lemma, r.morph);
  }
  // 31. a word Swete spells with the nasal not assimilated (ἐνκατελίπομεν, ἐνκαταλίπωμεν, ἐνκαταλείψομεν for ἐγκ-), the last rule, for a form no rule above read: the verb readings of its New Testament spelling are the form's (story mw-u2w5klk.957)
  if (!respelled && candidates.length === 0 && add.length === 0) {
    for (const r of respellings(form)) {
      if (r.third) continue;
      for (const reading of paradigmReadings(r.form, [], tbesg, true).add) if (reading.morph.startsWith('V-')) offer(reading.lemma, reading.morph);
    }
  }
  return { add, drop };
}

/** The second aorist indicative active's endings after the aorist stem, bare, with the persons each is (the third person's movable ν too). */
const SECOND_AORIST_INDICATIVE: ReadonlyArray<readonly [string, readonly string[]]> = [['ον', ['1S', '3P']], ['εσ', ['2S']], ['ε', ['3S']], ['εν', ['3S']], ['ομεν', ['1P']], ['ετε', ['2P']]];
/** The perfect active's endings after a second perfect's stem (λελοιπ-), bare, with the person each is. */
const PERFECT_ACTIVE_ENDINGS: ReadonlyArray<readonly [string, string]> = [['α', '1S'], ['ασ', '2S'], ['ε', '3S'], ['εν', '3S'], ['αμεν', '1P'], ['ατε', '2P'], ['ασιν', '3P'], ['ασι', '3P']];
/** The verbs whose second perfect has a stem the rules cannot guess (bare present, bare perfect stem with its reduplication): λείπω's λέλοιπα. */
const SECOND_PERFECT_STEMS: ReadonlyArray<readonly [string, string]> = [['λειπω', 'λελοιπ']];

/**
 * The readings of a compound of one of SECOND_AORIST_STEMS' verbs (story mw-u2w5klk.957): the second aorist indicative active after its augment (ἐγκατέλιπον, ἐγκατελίπομεν), the second aorist infinitive
 * (ἐγκαταλιπεῖν, with its circumflex) and the second perfect active of SECOND_PERFECT_STEMS (ἐγκαταλέλοιπα, V-RAI and V-2RAI, as the parser lists a second perfect beside the first). A simple verb is not read
 * (the New Testament has its forms), a stem that begins with a vowel has no augment ε- to find, and the compound must be a verb TBESG has (compoundOf).
 */
function secondStemReadings(form: string, lexicon: Lexicon): Array<{ lemma: string; morph: string }> {
  const bare = bareOf(form);
  const out: Array<{ lemma: string; morph: string }> = [];
  const nfd = form.normalize('NFD');
  const compound = (prefix: string, lemmaBare: string, augmented: boolean): string | undefined => {
    if (prefix.length < 2) return undefined;
    // the prefix gave up its vowel before the augment (ἐγκατ-έ-λιπον for ἐγκαταλείπω)
    for (const v of augmented ? ['', 'α', 'ο', 'ι', 'ε'] : ['']) {
      const lemma = compoundOf(lexicon, `${prefix}${v}`, lemmaBare);
      if (lemma) return lemma;
    }
    return undefined;
  };
  for (const [lemmaBare, stem] of SECOND_AORIST_STEMS) {
    if (lemmaBare === 'γινομαι' || VOWEL_LETTERS.includes(stem[0])) continue;
    for (const [ending, persons] of SECOND_AORIST_INDICATIVE) {
      if (!bare.endsWith(`${stem}${ending}`)) continue;
      const augmented = bare.slice(0, -(stem.length + ending.length));
      if (!augmented.endsWith('ε')) continue;
      const lemma = compound(augmented.slice(0, -1), lemmaBare, true);
      if (lemma) for (const person of persons) out.push({ lemma, morph: `V-2AAI-${person}` });
    }
    if (bare.endsWith(`${stem}ειν`) && nfd.endsWith('ει\u0342ν')) {
      const prefix = bare.slice(0, -(stem.length + 3));
      const lemma = prefix.endsWith('ε') ? undefined : compound(prefix, lemmaBare, false);
      if (lemma) out.push({ lemma, morph: 'V-2AAN' });
    }
  }
  for (const [lemmaBare, stem] of SECOND_PERFECT_STEMS) {
    for (const [ending, person] of PERFECT_ACTIVE_ENDINGS) {
      if (!bare.endsWith(`${stem}${ending}`)) continue;
      const lemma = compound(bare.slice(0, -(stem.length + ending.length)), lemmaBare, false);
      if (lemma) for (const kind of ['R', '2R']) out.push({ lemma, morph: `V-${kind}AI-${person}` });
    }
  }
  return out;
}

const beside = (lemma: string, morph: string, via: string, source?: 'morpheus'): WordCandidate => ({ lemma, morph, support: 0, share: 0, via: [via], beside: true, ...(source ? { source } : {}) });

/**
 * THE order of a listing's readings against Morpheus's (story mw-u2w5klk.848, a fold of .827, .777 and .836): the ending rules rank a reading by the number of lemmas behind its rule, which says how common the rule is and
 * nothing of the form (ῥινός read as TBESG's stem ῥίν, 3 lemmas, ahead of the dictionary ῥίς; κέδρους as the masculine, 102, ahead of the feminine, 5; λάβῃς as the noun λαβή, 309, ahead of λαμβάνω, which no rule counts). Morpheus's
 * analyses are a lexicon's of the form itself: for a form the New Testament lacks (the caller's say), when the first reading is none of them and one of the others is (the same lemma by its letters, a name and a common word of the same letters
 * not the same, and the same parsing), the readings Morpheus gives lead, each side in its own order. Nothing is added or dropped, so a choice that names a reading the rules ranked first still finds it.
 */
export function morpheusFirst(candidates: readonly WordCandidate[], analyses: ReadonlyArray<{ lemma: string; code: string }>): WordCandidate[] {
  const backed = (c: WordCandidate): boolean => analyses.some((m) => m.code === c.morph && bareOf(m.lemma) === bareOf(c.lemma) && (isCapital(m.lemma) === isCapital(c.lemma) || isCapital(m.lemma)));
  // a hidden reading (a made-up or wrong lemma, not printed) keeps its place: only the ones the listing prints are put in order
  const shown = candidates.filter((c) => !c.hidden);
  if (shown.length < 2 || backed(shown[0]) || !shown.some(backed)) return [...candidates];
  const ordered = [...shown.filter(backed), ...shown.filter((c) => !backed(c))];
  let next = 0;
  return candidates.map((c) => (c.hidden ? c : ordered[next++]));
}

/** The words after the pending ones have been offered what a rule can add (`formOf` is the Greek form of a word's reference; `morpheus` the book's cache, when there is one). */
export function completeReadings(
  outs: readonly Out[],
  formOf: (ref: string) => string,
  morpheus?: MorpheusCache,
  parser?: Pick<Parser, 'lexicon' | 'ntPos'> & Partial<Pick<Parser, 'names'>>,
  context: CompleteContext = {},
): Out[] {
  return outs.map((word) => {
    if (!isPending(word)) return word;
    if (word.candidates.length === 0 && !parser) return word;
    const form = formOf(word.ref);
    const candidates = word.candidates.length === 0 ? fromTheForm(word.ref, form, context, morpheus) : parser ? tidy(word.candidates, form, parser) : [...word.candidates];
    const has = (morph: string): boolean => candidates.some((c) => c.morph === morph);
    const known = morpheus?.get(morpheusKey(formOf(word.ref)));
    if (known && known.analyses.length && word.candidates.length > 0 && !word.candidates.some((c) => c.source === 'morpheus')) {
      // on a word the New Testament shows, only a reading of a lemma the word already has (ταλαίπωρος, a two-ending adjective, beside its feminine): its counts are better than a second method's
      const unshown = unattested(word);
      const lemmas = new Set(word.candidates.map((c) => bareOf(c.lemma)));
      // Morpheus lists a contraction TBESG lists as a headword of its own (ᾠδός for ἀοιδός) too: no more a reading here than in the rules' candidates
      const contraction = (lemma: string): boolean => parser?.lexicon.get(bareOf(lemma))?.some((e) => e.lemma === lemma && e.contracted) === true && !parser.ntPos.has(lemma);
      const added: WordCandidate[] = [];
      for (const m of known.analyses) {
        if (!unshown && !lemmas.has(bareOf(m.lemma))) continue;
        if (contraction(m.lemma)) continue;
        // a name and a common word of the same letters are two lemmas: Morpheus's common word is not the name's reading (story mw-u2w5klk.485: the name Βλάστος N-GSM and Morpheus's βλαστός N-GSM); his name is the common word's, as it was
        if (!candidates.some((c) => bareOf(c.lemma) === bareOf(m.lemma) && (isCapital(c.lemma) === isCapital(m.lemma) || isCapital(m.lemma)) && c.morph === m.code)) added.push(beside(m.lemma, m.code, VIA_MORPHEUS, 'morpheus'));
      }
      // candidates that are all analogy's are a guess at a stem, Morpheus's a lexicon's analysis of the form itself: his readings come first (story mw-u2w5klk.371; weighMorpheus does the same)
      if (added.length && candidates.every((c) => c.analogy)) candidates.unshift(...added);
      else candidates.push(...added);
    }
    // the readings of a form's shape (story mw-u2w5klk.380): before the vocative, which follows from the nominative
    const shaped = shapeReadings(candidates, form, word.ref, parser, context);
    candidates.splice(0, candidates.length, ...shaped);
    // a letter with a tick is a number (story mw-u2w5klk.448): beside the readings the letter has as a word (η᾽ as ἤ, ι᾽ as εἰ)
    for (const n of numeralReadings(form)) if (!candidates.some((c) => c.lemma === n.lemma && c.morph === n.morph)) candidates.push(beside(n.lemma, n.morph, VIA_NUMERAL));
    for (const c of [...candidates]) {
      const cng = cngOf(c.morph);
      if (!cng || c.hidden || cng[0] !== 'N' || !(cng[1] === 'P' || cng[2] === 'N')) continue;
      const vocative = withCng(c.morph, `V${cng.slice(1)}`);
      if (!has(vocative) && !candidates.some((x) => x.morph === vocative)) candidates.push(beside(c.lemma, vocative, VIA_VOCATIVE));
    }
    // a form that is only an address in the New Testament has no nominative to answer with (ἀπερίτμητοι, 1Sa.31:4#22, is A-VPM alone): the nominative beside it
    for (const c of [...candidates]) {
      const cng = cngOf(c.morph);
      if (!cng || cng[0] !== 'V' || !(cng[1] === 'P' || cng[2] === 'N')) continue;
      const nominative = withCng(c.morph, `N${cng.slice(1)}`);
      // as with the vocative, a parsing another lemma's candidate already has is not offered again (the listing's lemma-less row would be ambiguous)
      if (!candidates.some((x) => x.morph === nominative)) candidates.push(beside(c.lemma, nominative, VIA_NOMINATIVE));
    }
    for (const c of [...candidates]) {
      const cng = cngOf(c.morph);
      if (!cng || cng[2] !== 'M' || !c.morph.startsWith('N-') || !SEPTUAGINT_FEMININE.has(bareOf(c.lemma))) continue;
      const feminine = withCng(c.morph, `${cng.slice(0, 2)}F`);
      if (!candidates.some((x) => x.morph === feminine && x.lemma === c.lemma)) candidates.push(beside(c.lemma, feminine, VIA_FEMININE));
    }
    for (const c of [...candidates]) {
      const cng = cngOf(c.morph);
      if (!cng || cng[2] !== 'F' || !c.morph.startsWith('N-') || !SEPTUAGINT_MASCULINE.has(bareOf(c.lemma))) continue;
      const masculine = withCng(c.morph, `${cng.slice(0, 2)}M`);
      if (!candidates.some((x) => x.morph === masculine && x.lemma === c.lemma)) candidates.push(beside(c.lemma, masculine, VIA_MASCULINE));
    }
    // a noun Morpheus gives in one gender where the article before it is of another (story mw-u2w5klk.449: τοὺς ἅλως, Morpheus's N-APF)
    for (const c of articleGender(candidates, word.ref, formOf)) candidates.push(c);
    // a name the New Testament's other person has taken: the form itself beside it (Βαρακεί beside Βαράκ)
    if (parser && context.capital?.(word.ref) && word.notes.some((n) => n.startsWith('spelling:')) && candidates.length > 0 && candidates.every((c) => c.morph.startsWith('N-') && isCapital(c.lemma)) && !candidates.some((c) => plain(c.lemma) === plain(form))) {
      for (const n of formNameReadings(form)) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_FORM), source: 'form' });
    }
    // a name the lexicons or Morpheus read as a common word, or in the one gender a lexicon has it (story mw-u2w5klk.438: Λεία as λεῖος and λεία, Καδής as κάδος, Ἅνναν as Ἄννας N-ASM): the name's own readings of its shape beside them
    // (a verb among the readings does not keep a form in -ας from being a name when none of them is a capital's but Morpheus's: Εἴρας, 2Sa.20:26#3, was εἰρ, ἐρῶ and εἴρω; not -σας, -ξας, -ψας, -κας, which a participle or a perfect ends in; story mw-u2w5klk.698)
    if (parser && context.capital?.(word.ref) && candidates.some((c) => !c.source) && candidates.every((c) => /^(N-|A-|ADV)/.test(c.morph) || (c.morph.startsWith('V-') && /ασ$/.test(bareOf(form)) && !/[σξψκ]ασ$/.test(bareOf(form)) && !candidates.some((x) => isCapital(x.lemma) && x.source !== 'morpheus')))) {
      const parserName = candidates.some((c) => isCapital(c.lemma) && c.source !== 'morpheus' && c.source !== 'form');
      const owed = parserName ? [...nameOtherGender(form, candidates), ...nameOtherCase(form, candidates)] : context.lowerCase?.(form) ? [] : nameBesideMorpheus(form, candidates);
      for (const n of owed) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_FORM), source: 'form' });
    }
    // a gentilic the lexicon or Morpheus reads as an adjective (story mw-u2w5klk.542: Ἀμορραίων as Ἀμορραῖος A-GPM) is the noun for the man too: the capital mid-clause says so, and the masculine noun is offered beside the adjective
    if (parser && context.capital?.(word.ref) && !context.lowerCase?.(form) && candidates.every((c) => /^(N-|A-|ADV)/.test(c.morph))) {
      for (const n of nameFromAdjective(candidates)) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_FORM), source: 'form' });
    }
    // a name that does not decline takes its article's gender and number, a place named in the neuter plural its plural (story mw-u2w5klk.698: τῇ Ἀβέλ, τὰ Βαλλάθ, Γάλγαλα; parser.ts widerNameReadings)
    if (parser && context.capital?.(word.ref) && isCapital(form)) {
      for (const n of widerNameReadings(form, candidates, articleBefore(word.ref, formOf) ?? [])) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_WIDER), source: 'form' });
    }
    // a name Morpheus reads only as a lower-case noun it makes up (story mw-u2w5klk.519: Job.42:17#56 Ζάρε as ζάρος N-VSM, a lemma neither TBESG nor the New Testament has): the capital in mid-clause says a name, and its ending is
    // none a rule reads (-ε after a consonant with the accent earlier, a vocative's or an imperative's in Greek), so the form is the name's own lemma in every case of every gender, beside Morpheus's
    if (parser && context.capital?.(word.ref) && isCapital(form) && !context.lowerCase?.(form) && formNameReadings(form).length === 0 && [...form.normalize('NFC')].length >= 3 && /^[\p{Script=Greek}]+$/u.test(form.normalize('NFC'))
      && candidates.length > 0 && candidates.every((c) => c.source === 'morpheus' && c.morph.startsWith('N-') && !isCapital(c.lemma) && !knownLemma(c.lemma, parser))) {
      const lemma = form.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');
      for (const n of formNameCandidates(lemma)) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_FORM), source: 'form' });
    }
    let guessedName = false;
    // a capital that does not open a clause on a word the New Testament does not show, which the ending rules alone read and Morpheus does not read at all (a verb opening a quotation, Καταφιλήσω, Morpheus reads; the capital of Swete's
    // direct speech is no name's) (story mw-u2w5klk.716: 1Ki.6:4#12 Νεισῷ as νίζω, 4:18#2 Ἀδαί as ᾍδης and ᾄδω): the rules' readings of a name are a guess
    // at a stem, so they are hidden (still candidates a choice may name) and the name's own readings follow, a Greek name's by its ending or, with none, the form as the lemma in every case of every gender
    if (parser && context.capital?.(word.ref) && isCapital(form) && !context.lowerCase?.(form) && word.notes.includes(NOTE_NOT_IN_NT) && !known?.analyses.length && candidates.length > 0 && !candidates.some((c) => c.hidden)
      && candidates.every((c) => !c.source && !c.beside && c.via?.[0]?.startsWith('rule:') === true && c.morph !== 'N-PRI' && !sameStem(c.lemma, bareOf(form)) && !/(reduplication|augment) undone/.test(c.via?.[0] ?? ''))
      && LAST_SYLLABLE_ACCENTED.test(form.normalize('NFD'))
      && [...form.normalize('NFC')].length >= 3 && /^[\p{Script=Greek}]+$/u.test(form.normalize('NFC'))) {
      const readings = formNameReadings(form);
      const named = readings.length > 0 ? readings : formNameCandidates(form.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC'));
      for (let i = 0; i < candidates.length; i++) candidates[i] = { ...candidates[i], hidden: true };
      for (const n of named) candidates.push({ ...beside(n.lemma, n.morph, VIA_NAME_FOR_JUNK), source: 'form' });
      guessedName = true;
    }
    // the readings a form's own shape is owed that no rule above gave (story mw-u2w5klk.787, a fold of .747, .750, .759, .760 and .763): after the junk rule, which reads the candidates as they were
    if (parser && !guessedName) for (const g of gapReadings(candidates, form, word.ref, parser, context, word.notes)) candidates.push(g);
    // a name the lexicon lists under two spellings ('Μωϋσῆς, Μωσῆς') is one lemma, whichever spelling a form rule read it under (story mw-u2w5klk.543: Μωσῆν, Μωσεῖ): the lexicon's lemma
    if (parser && candidates.some((c) => c.source === 'form')) {
      const names = twoSpellingNames(parser.ntPos);
      if (names.length > 0) {
        for (const c of candidates) if (c.source === 'form' && isCapital(c.lemma)) c.lemma = listedLemma(c.lemma, names);
        const seen = new Set<string>();
        candidates.splice(0, candidates.length, ...candidates.filter((c) => !seen.has(`${c.lemma}|${c.morph}`) && !!seen.add(`${c.lemma}|${c.morph}`)));
      }
    }
    // a form in -οσαν is the second aorist's -ον with the third person's -σαν (εἴποσαν: εἶπον), not the first aorist of a verb the ending rules make up from its stem (ἐπόζω, supported 32 times to εἶπον's 6): the second aorist reading first (story mw-u2w5klk.439)
    // and Morpheus's own first aorist third plural (ὤμοσαν: ὄμνυμι, ahead of the nouns ὠμός and ὦμος the rules guess, Gen.21:31#13) leads too (story mw-u2w5klk.516)
    if (/οσαν$/u.test(bareOf(form))) {
      const leads = (c: WordCandidate): boolean => c.morph === 'V-2AAI-3P' || (c.source === 'morpheus' && c.morph === 'V-AAI-3P');
      if (candidates.some(leads)) candidates.splice(0, candidates.length, ...candidates.filter(leads), ...candidates.filter((c) => !leads(c)));
    }
    // the lemma in the other case, where Swete prints it so (OTHER_CASE_LEMMAS): a capital lemma only for a form with a capital
    for (const c of [...candidates]) {
      const other = c.hidden ? undefined : OTHER_CASE_LEMMAS.get(c.lemma.normalize('NFC'));
      if (other && (!isCapital(other) || isCapital(form)) && !candidates.some((x) => x.lemma.normalize('NFC') === other && x.morph === c.morph)) candidates.push(beside(other, c.morph, VIA_OTHER_CASE));
    }
    // the circumflex on a final η is the adjective's (ψευδῆ), the noun's plural in -η is accented on its stem (ψεύδη): the adjective's readings lead the noun's of the same stem (story mw-u2w5klk.661)
    candidates.splice(0, candidates.length, ...accentedAdjectiveFirst(candidates, form));
    if (!parser) return junkReadings(withNominalTwins(changed(word, personal(candidates)), form), form);
    // the headword of a lemma TBESG says is a variant (γένημα for γέννημα), of the readings the junk judge left (story mw-u2w5klk.631)
    const judged = withoutUnfounded(junkReadings(madeUp(withNominalTwins(withParadigm(word, personal(candidates), formOf(word.ref), parser), form), form, parser, context.capital?.(word.ref) === true), form, parser.lexicon), form, parser);
    const variants = variantReadings(judged.candidates, parser);
    const done = variants.length ? changed(judged, [...judged.candidates, ...variants]) : judged;
    // the readings the paradigm and the rest added to a name the rules guessed at (ᾄδω V-AMM-2S beside Ἀδαί) are as much a guess: only the name's own are listed
    const marked = guessedName ? { ...done, candidates: done.candidates.map((c) => (c.source === 'form' || c.hidden ? c : { ...c, hidden: true as const })) } : done;
    // a capital mid-clause that only the rules' guesses read as a common noun, and the feminine of a nation in -ισσα (story mw-u2w5klk.958): after the judge, which hides the junk of a stem that is the whole lemma
    const guessedNames = nameAmongGuesses(marked.candidates, form, context.capital?.(word.ref) === true, context.lowerCase?.(form) === true, word.notes, context.opening?.(word.ref) === true);
    const named = guessedNames.length ? { ...marked, candidates: [...marked.candidates, ...guessedNames] } : marked;
    // a name and the common word its letters spell, and a name's cases (story mw-u2w5klk.774): last, on the readings as they stand
    const settled = nameVersusCommon(named.candidates, form, context.capital?.(word.ref) === true, context.lowerCase?.(form) === true);
    // a name one letter from a form no lexicon reads (story mw-u2w5klk.949): after every rule, so none reads it as the form's own
    const near = parser.names ? nameOneLetterApart(settled.candidates, form, parser.names) : [];
    if (near.length) settled.candidates = [...settled.candidates, ...near];
    // the name of a word in lower case (story mw-u2w5klk.960): after nameVersusCommon, so the word's own readings lead and no common word is added under the name
    const spelled = lowerCaseSpelledName(settled.candidates, form, word.notes, context, morpheus, parser.names ?? NO_NAMES);
    if (spelled.length) settled.candidates = [...settled.candidates, ...spelled];
    // a name Swete writes in lower case elsewhere too, which the rules above leave alone for that (story mw-u2w5klk.981)
    const introduced = nameAlsoInLowerCase(settled.candidates, form, word.ref, formOf, context);
    if (introduced.length) settled.candidates = [...settled.candidates, ...introduced];
    // the order, last, so that no reading is added or dropped by it: a form the New Testament lacks has the readings a lexicon's analysis of the form itself gives lead the rules' that it does not (story mw-u2w5klk.848)
    const ordered = ownSpellingFirst(known && !isCapital(form) && word.notes.includes(NOTE_NOT_IN_NT) ? morpheusFirst(settled.candidates, known.analyses) : settled.candidates);
    // (a word the listing now gives a reading is no longer one for the model to guess: story mw-u2w5klk.981)
    const notes = ordered.some((c) => !c.hidden) ? named.notes.filter((n) => n !== NOTE_NO_CANDIDATE) : named.notes;
    const added = settled.added || near.length || spelled.length || introduced.length;
    return { ...named, candidates: ordered, notes: added && !notes.includes(NOTE_COMPLETED) ? [...notes, NOTE_COMPLETED] : notes };
  });
}

export const VIA_NAME_ALSO_LOWER = 'a capital mid-clause on a word Swete also writes in lower case, where the words round it say a name (υἱοὶ Φόρος, Neh.7:8#2; καὶ Λοβόν, Deu.1:1#25): the form as the name\'s lemma, in every case of both genders, after the word\'s own readings';

/** The words a name follows (bare letters): υἱός and θυγάτηρ, the article, καί and δέ, and the prepositions. */
const INTRODUCES_A_NAME: ReadonlySet<string> = new Set(
  'υιοι υιοσ υιου υιω υιον υιων υιοισ θυγατηρ θυγατερα και δε τον του τω την τησ τη ο η το των τοισ τουσ τα τασ οι αι εν εξ εκ εισ εωσ απο προσ'.split(' '),
);

/**
 * A capital mid-clause on a word Swete also writes in lower case is a speech's first word far more often than a name (Τί, Τάδε, Ἀνάβηθι), so the name rules above leave it alone (`lowerCase`). Here it is a name too
 * only where the words round it say so: the word before it introduces a name (`INTRODUCES_A_NAME`), or the two after it are capitals Swete writes in no lower case and Greek does not decline (a list: Φόρος, Φααδμωάβ,
 * Ἠλάμ, Neh.10:14#4). Not where the listing has a name already, where a reading is a verb's or a particle's, for πᾶς, or for a form that is only a genitive or a dative of the common word (Σιαγόνος, Ὑψίστου).
 * Where Swete also writes the name with a capital and the stress on its last vowel (Φορός, Ezr.10:25#6, for Φόρος), that spelling is offered too, after the form's: one man's house has one lemma (story mw-u2w5klk.987).
 */
function nameAlsoInLowerCase(candidates: readonly WordCandidate[], form: string, ref: string, formOf: (ref: string) => string, context: CompleteContext): WordCandidate[] {
  const nfc = form.normalize('NFC');
  if (!context.capital?.(ref) || !context.lowerCase?.(form) || !isCapital(nfc) || !/^[\p{Script=Greek}]+$/u.test(nfc) || [...nfc].length < 2) return [];
  const shown = candidates.filter((c) => !c.hidden);
  if (shown.length === 0 || shown.some((c) => isCapital(c.lemma) || !/^[NAS]-/.test(c.morph) || bareOf(c.lemma) === 'πασ') || shown.every((c) => /^[GD]/.test(cngOf(c.morph) ?? ''))) return [];
  const at = /^(.*#)(\d+)$/.exec(ref);
  if (!at) return [];
  const nearby = (offset: number): string => formOf(`${at[1]}${Number(at[2]) + offset}`) ?? '';
  const indeclinable = (f: string): boolean => isCapital(f) && !context.lowerCase?.(f) && formNameLemma(f) !== undefined;
  if (!(Number(at[2]) > 1 && INTRODUCES_A_NAME.has(bareOf(nearby(-1)))) && !(indeclinable(nearby(1)) && indeclinable(nearby(2)))) return [];
  const lemma = nfc.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');
  const oxytone = stressedLast(lemma);
  const lemmas = oxytone !== lemma && context.capitalForm?.(oxytone) ? [lemma, oxytone] : [lemma];
  return lemmas.flatMap((l) => formNameCandidates(l).map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_ALSO_LOWER), source: 'form' as const })));
}

/** A word in NFC with its one acute moved to its last vowel (Φόρος: Φορός); the word as it was when it has no single acute, or a circumflex. */
function stressedLast(word: string): string {
  const d = word.normalize('NFD');
  if (d.split('\u0301').length !== 2 || d.includes('\u0342')) return word;
  const bare = d.replace('\u0301', '');
  const last = [...bare.matchAll(/[αεηιουω][\u0308\u0313\u0314]*/giu)].at(-1);
  if (!last) return word;
  const at = last.index + last[0].length;
  return `${bare.slice(0, at)}\u0301${bare.slice(at)}`.normalize('NFC');
}

export const VIA_NAME_SPELLED_WITH_CAPITAL = 'a word in lower case that Swete writes with a capital elsewhere: the name of that spelling (κύρου, the king Κῦρος), after the word\'s own readings';

/**
 * A word Swete prints in lower case and the New Testament does not show, whose capital spelling he writes in mid-clause, is also offered the names of that spelling (parser.ts lowerCaseNameReadings). Not a word
 * that already reads as a noun or an adjective: its capital is a quotation's first word, and Morpheus's capital lemma of it (Καλή for καλή, Sol.1:5#4; Ὕψιστος for ὕψιστον) is no name the word lacks.
 */
function lowerCaseSpelledName(candidates: readonly WordCandidate[], form: string, notes: readonly string[], context: CompleteContext, morpheus: MorpheusCache | undefined, names: Parser['names']): WordCandidate[] {
  const capital = capitalSpelling(form);
  if (!capital || !notes.includes(NOTE_NOT_IN_NT) || !context.capitalForm?.(capital) || candidates.some((c) => !c.hidden && /^[NA]-/.test(c.morph))) return [];
  const read = morpheus?.get(morpheusKey(capital))?.analyses ?? [];
  const analyses = read.some((a) => isCapital(a.lemma)) ? read : genitiveOfNameInBook(capital, morpheus);
  return lowerCaseNameReadings(form, candidates, names, analyses).map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_SPELLED_WITH_CAPITAL), source: n.from }));
}

/**
 * A book that prints a word's capital spelling nowhere has no reading of it in its cache (2 Chronicles writes κύρου in lower case alone, and Κύρου is Ezra's): the genitive in -ου of a name in -ος that Morpheus reads
 * anywhere in the book (Κῦρος, 2Ch.36:23#3).
 */
function genitiveOfNameInBook(capital: string, morpheus: MorpheusCache | undefined): Array<{ lemma: string; code: string }> {
  const letters = bareOf(capital);
  if (!morpheus || !letters.endsWith('ου')) return [];
  const nominative = `${letters.slice(0, -2)}οσ`;
  for (const { analyses } of morpheus.values()) {
    const named = analyses.find((a) => isCapital(a.lemma) && /^N-[NGDAV]SM$/.test(a.code) && bareOf(a.lemma) === nominative);
    if (named) return [{ lemma: named.lemma, code: 'N-GSM' }];
  }
  return [];
}

/** The form's first letter a capital, in NFC: undefined for a form that has one, or has one inside it (two words Swete's file glued, ἐνΣηλώμ, are no name's spelling). */
function capitalSpelling(form: string): string | undefined {
  const [first, ...rest] = [...form.normalize('NFC')];
  const capital = (first.toUpperCase() + rest.join('')).normalize('NFC');
  return !isCapital(capital) || isCapital(form) || rest.some((ch) => ch !== ch.toLowerCase()) ? undefined : capital;
}

export const VIA_NAME_ONE_LETTER = 'a name that does not decline one letter from this form, which no lexicon reads: the name, if Swete\'s print has a letter wrong';

/**
 * A capitalised word that no lexicon reads (every shown reading is from the form alone, or there is none) is also offered the names one letter from it (parser.ts nearNameReadings), after the form's own readings: the word
 * may be a name of its own. A word with no reading at all gets the form itself as a lemma first, so the model is not held to a neighbour (Βάλα, Gen.46:21#4, beside Σαλά and Βαλάκ).
 */
function nameOneLetterApart(candidates: readonly WordCandidate[], form: string, names: Parser['names']): WordCandidate[] {
  const shown = candidates.filter((c) => !c.hidden);
  // (under the form's own lemma, the indeclinable noun's cases a rule adds, and Morpheus's reading, which rulesOwnReadings labels 'form' afterwards (Ἐσρών, Rut.4:19#1), are from the form too)
  const own = new Set(shown.filter((c) => c.source === 'form').map((c) => c.lemma));
  const fromForm = (c: WordCandidate): boolean => c.source === 'form' || (own.has(c.lemma) && (c.source === 'morpheus' || (c.source === undefined && c.beside === true)));
  if (!isCapital(form) || !shown.every(fromForm)) return [];
  const near = nearNameReadings(form, candidates, names).map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_ONE_LETTER), source: 'name' as const }));
  if (near.length === 0 || shown.length > 0) return near;
  const itself = formNameCandidates(form.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC'));
  return [...itself.map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_ONE_LETTER), source: 'form' as const })), ...near];
}

export const VIA_NAME_AMONG_GUESSES = 'a capital mid-clause that Swete writes in lower case nowhere and that only the rules\' guesses at a common noun read (Χούς beside χοῦς, Gen.10:7#3): the form as the name\'s lemma, in every case of both genders';
export const VIA_NAME_BESIDE_PARTICLE = 'a capital in -ς that only a particle of other letters reads (Ὢς beside ὡς, Ἁνάς beside ἀνά): the form as the name\'s lemma, in every case of both genders';
export const VIA_NATION_IN_ISSA = 'the feminine of a nation in -ισσα that no lexicon has (Αἰθιόπισσαν, Num.12:1#18; Ἀράβισσαν, Job.42:17#45): the noun in -ισσα, in the case its ending has';
/** The endings of a feminine in -ισσα (bare letters, after the -ισσ-) and the cases each has: -α the nominative and the vocative, -αν the accusative, -αι the plural's nominative and vocative, -ας its accusative. */
const ISSA_ENDINGS: ReadonlyArray<readonly [string, readonly string[]]> = [['α', ['NSF', 'VSF']], ['αν', ['ASF']], ['αι', ['NPF', 'VPF']], ['ασ', ['APF']]];

/**
 * THE rule for the readings of a capital the judge left a common noun's guess alone (story mw-u2w5klk.958, a fold of .797 and .756, and the sweep of the 60 books), run on the readings as the judge leaves them; only what the word lacks:
 *   - a capital mid-clause (`mid`) that Swete writes in lower case nowhere, the New Testament does not show, and whose shown readings are all nouns or adjectives the rules guessed at (Χούς beside χοῦς N-NSM, the common noun of the very letters: Gen.10:7#3, 1Ch.1:9#3; the verbs a word like
 *     Θαρσίς has beside, and the readings of Morpheus and TBESG, are left to the rules before): the form as the name's lemma in each case of both genders;
 *   - the feminine of a nation in -ισσα (Αἰθιόπισσαν, Ἀράβισσαν) with no shown reading at all: the noun in -ισσα, as Swete's forms of it show it, in each case its ending has (-α, -αν, -αι, -ας; the accent as the form has it, off the ι before the σσ).
 */
export function nameAmongGuesses(candidates: readonly WordCandidate[], form: string, mid: boolean, lowerCase: boolean, notes: readonly string[], opening = false): WordCandidate[] {
  const nfc = form.normalize('NFC');
  if (!(mid || opening) || lowerCase || !isCapital(nfc) || !/^[\p{Script=Greek}]+$/u.test(nfc) || [...nfc].length < 2 || !notes.includes(NOTE_NOT_IN_NT)) return [];
  const live = candidates.filter((c) => !c.hidden);
  if (live.some((c) => isCapital(c.lemma))) return [];
  const own = (lemma: string, morph: string): boolean => candidates.some((c) => c.lemma === lemma && c.morph === morph);
  // a word in -ς (of two letters or more: Ὢς) whose every shown reading is a particle that does not decline, of other letters or another accent and breathing (Ὢς beside ὡς, Gen.10:23#4, 1Ch.1:42#11; Ἁνάς beside ἀνά, 1Ch.19:2#9): a capital that opens a clause says
  // nothing, so the form is a name's by its ending and by being no particle's; a form Swete writes in lower case somewhere is none (lowerCase, above), nor is one with a noun, an adjective or a verb among its readings
  if (live.length > 0 && /ς$/.test(nfc) && live.every((c) => /^(PREP|PRT|CONJ|ADV|COND|INJ)/.test(c.morph) && !isCapital(c.lemma) && plain(c.lemma) !== plain(nfc))) {
    const named = nfc.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');
    return formNameCandidates(named).filter((n) => !own(n.lemma, n.morph)).map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_BESIDE_PARTICLE), source: 'form' as const }));
  }
  if (!mid || [...nfc].length < 3) return [];
  if (live.length === 0) {
    const issa = /^(.+ισσ)(α|αν|αι|ας)$/u.exec(nfc.normalize('NFD').replace(/[\u0300\u0301]/g, (m) => m).normalize('NFC'));
    // (the accent of -ισσα is on the syllable before the ι: Αἰθιόπισσα; a form accented on the ι, as the genitive's Αἰθιοπίσσης is, is not one of these endings)
    if (!issa || /ί[^ὐ]*σσ(α|αν|αι|ας)$/u.test(nfc) || bareOf(nfc).slice(0, -3) === '') return [];
    const ending = bareOf(issa[2]);
    const lemma = `${issa[1]}α`;
    const row = ISSA_ENDINGS.find(([e]) => e === (ending === 'ας' ? 'ασ' : ending));
    return row ? row[1].filter((code) => !own(lemma, `N-${code}`)).map((code) => beside(lemma, `N-${code}`, VIA_NATION_IN_ISSA)).map((c) => ({ ...c, source: 'form' as const })) : [];
  }
  // (a word whose shown readings are the rules' guess at a common noun or adjective alone: no verb, no particle, nothing Morpheus or the lexicon or the New Testament gives)
  // (and one of them is the very word, the common noun whose letters the name spells: χοῦς for Χούς; not πανβασιλεύς for Πανβασιλεῖ, the Almighty King of Sir.50:15#18)
  if (!live.every((c) => /^[NA]-/.test(c.morph) && !c.source && c.via?.[0]?.startsWith('rule:') === true) || !live.some((c) => bareOf(c.lemma) === bareOf(nfc))) return [];
  const lemma = nfc.normalize('NFD').replaceAll('\u0300', '\u0301').normalize('NFC');
  return formNameCandidates(lemma).filter((n) => !own(n.lemma, n.morph)).map((n) => ({ ...beside(n.lemma, n.morph, VIA_NAME_AMONG_GUESSES), source: 'form' as const }));
}

export const VIA_EUS_PLURAL = 'a noun in -εύς: the plural in -εῖς is the nominative, the vocative and the accusative alike (TAGNT shows the one case a form has: ἱππεῖς)';
export const VIA_EUS_SPELLED = 'a noun in -ιεύς that Swete spells -εεύς (ἁλεεῖς for ἁλιεῖς): the lexicon\'s noun in each case its ending has';
export const VIA_MEASURE_EUS = 'a measure the Septuagint writes as a noun in -εύς (χοεύς, TBESG\'s χοῦς N-M): the noun in each case its ending has';
export const VIA_NAME_OF_ITS_SHAPE = 'a name the rules read as another name or as a common word, or write in one gender: the form itself as the lemma, in every case of the masculine and the feminine (Μαναήμ, Σάμα, Ἰωκάβα, Ἀρά)';
export const VIA_NAME_OTHER_GENDER = 'an indeclinable name TAGNT or TBESG has in one gender: every case of the other (Χαναάν the land, Χανάαν the man)';
export const VIA_NAME_HEBREW_PLURAL = 'a name in the Hebrew plural -ίμ, -είμ or -είν (Βααλείμ, the Baals; Χεττιείν): every case of the plural, in each gender'
export const VIA_NAME_ACCUSATIVE = 'a Hebrew name in -ας after a vowel that Swete writes in every case with the nominative\'s letters: also the dative and the accusative (Ἀχειμάας, τὸν Ἀχειμάας)';
export const VIA_INDECLINABLE_SLOTS = 'a noun in the Hebrew plural -ίμ (χερουβίμ, whose form the rules read in a few cases): the lemma in every case, number and gender';
export const VIA_NAME_EUS_PLURAL = 'a capital mid-clause in -εῖς that no lexicon has: the plural of a noun in -εύς, its nominative, vocative and accusative (Ἀμαζονεῖς, the Amazons)';
export const VIA_NAME_IN_AS = 'a name in -ας that Swete writes with a final α (Νεεμία for Νεεμίας) and the listing read in the vocative alone: its other cases';
export const VIA_PERFECT_PARTICIPLE_ASM = 'a perfect active participle in -ότα: the neuter plural\'s form is the masculine accusative singular too (εἰδότα)';
/** The endings of a noun in -εύς (ἱππεύς, ἁλιεύς, χοεύς) after its stem, bare letters. */
const EUS_ENDINGS: Endings = [
  ['ευσ', ['NSM']], ['ευ', ['VSM']], ['εωσ', ['GSM']], ['ει', ['DSM']], ['εα', ['ASM']], ['εισ', ['NPM', 'VPM', 'APM']], ['εασ', ['APM']], ['εων', ['GPM']], ['ευσι', ['DPM']], ['ευσιν', ['DPM']],
];
/** The measures the Septuagint writes as a noun in -εύς that TBESG heads under the contracted lemma (χοεύς, χοεῖς 1Ki.7:24#7: TBESG's χοῦς G9753, N-M, 'a measurement of liquid'): the Septuagint's lemma, then TBESG's. NFC. */
const MEASURES_IN_EUS: ReadonlyArray<readonly [lemma: string, headed: string]> = [['χοεύς', 'χοῦς']].map(([a, b]) => [a.normalize('NFC'), b.normalize('NFC')] as const);
/** The endings of a verb's form that no Hebrew name takes, in bare letters: the first plural's -μεθα, the middle's -ται, the perfect's -κα, the participle's -ουσα, and an aorist participle's -σα after three letters or more (Παραπορευόμεθα, Μεματαίωταί, Κέχρικά, Ἁγιάζουσα, Ἀναστάσα; not the name Ἄσα). */
const VERBAL_ENDING = /(μεθα|ται|κα|ουσα|.{3}(ασα|ησα|υσα|ωσα|ισα))$/;
/** The endings of a verb the rules read nothing of (an imperative in -τωσαν, -σθω, -σθε, a plural in -τε, a third plural in -σαν): a capital word with no candidate and one of them opens a quotation, it is no name (Γενηθήτωσαν, Ἰκανούσθω; story mw-u2w5klk.844). */
const ZERO_VERBAL_ENDING = /(σαν|σθ(ω|ε|αι)|[ηεα]τε)$/;
export const VIA_ADVERB_IN_ISTI = 'an adverb in -ιστί of a nation the lexicon names (Ἰουδαϊστί, in the language of Judah; TBESG has Ἑλληνιστί and Ἑβραϊστί): the lexicon\'s spelling, with its diaeresis and its accent on the last syllable';
/** The adverb in -ιστί of a form that spells one, as TBESG writes it (Ἑβραϊστί): the first letter a capital with its breathing, a diaeresis on the ι of -ιστί after a vowel, the acute on the last letter; other marks off. */
function nationAdverb(form: string): string {
  const units = [...form.normalize('NFD').matchAll(/(\p{L})([\u0300-\u036f]*)/gu)].map((m) => ({ base: m[1], marks: m[2] }));
  const last = units.length - 1;
  return units
    .map(({ base, marks }, i) => {
      const letter = i === 0 ? base.toUpperCase() : base;
      const breathing = i === 0 ? marks.replace(/[^\u0313\u0314]/g, '') : '';
      const diaeresis = i === last - 3 && i > 0 && VOWEL_LETTERS.includes(plain(units[i - 1].base)) ? '\u0308' : '';
      return `${letter}${breathing}${diaeresis}${i === last ? '\u0301' : ''}`;
    })
    .join('')
    .normalize('NFC');
}

/**
 * THE rule for the readings a form's own shape is owed that the listing left out (story mw-u2w5klk.787, a fold of .747, .750, .759, .760 and .763: a guess row had the right reading and no candidate offered it). What it adds, beside
 * the candidates and only what the word lacks:
 *   - a noun in -εύς in the plural: -εῖς is the nominative, the vocative and the accusative (ἱππεῖς had N-APM alone, Isa.22:7#11), and a measure TBESG heads as χοῦς N-M is the Septuagint's χοεύς in each case its ending has (`MEASURES_IN_EUS`; χοεῖς, 1Ki.7:24#7, had the adjective χοῦς);
 *   - a name a capital mid-clause says (`context.capital`) whose readings are all a rule's guess or Morpheus's (Μαναὴμ read as Μαναήν N-GSM, Σάμα as the island Σάμος, Ἑρμὰ as Ἑρμᾶς) and whose shape is a Hebrew name's (formNameLemma) or a consonant and an α: the form as
 *     the lemma in each case of both genders. A form Swete writes in lower case elsewhere (Ἰδού) only where a common noun of its letters is among them (ἀρά, the man Ἀρά, 1Ch.7:38#8): a quotation's first word is a particle or a verb;
 *   - a name only the listing's own guess or Morpheus reads (Ἰωκάβα, Ἰαάρα, Ἀχεισάμα, Ἄζα, Δάρα in the feminine alone), also where a capital opens a clause: the masculine too, and every case;
 *   - a name in -ας after a vowel that the listing read in the genitive too (Ἀχειμάας): the dative and the accusative (τὸν Ἀχειμάας, 1Ch.6:8#10);
 *   - an indeclinable name a `name` reading has in one gender (Χαναάν N-ASF, N-GSF: the land): every case of the other, for the man (Χανάαν, 1Ch.7:10#14); a masculine in -α or -ιά also the feminine (Ἀβιά, 1Ch.2:24#14, a woman; story mw-u2w5klk.802);
 *   - the forms of a Hebrew name the shape rule left out (story mw-u2w5klk.802, a fold of .790, .793, .800 and .801): a name in -αα, -αε or -ες after a consonant (Σεμάα, Σάγαε, Κέδες) is shaped as a name in -α is, with no candidate needed; a `name` reading under the form's letters less a final ν
 *     (Ἀσά for Ἀσάν) is a guess at the form; a name in -ίμ, -είμ or -είν (Βααλείμ, Χεττιείν) has the plural in every case and gender (VIA_NAME_HEBREW_PLURAL).
 *   - (story mw-u2w5klk.803, a fold of .799, .794, .795, .748 and .810) a name beside the verbs the rules or Morpheus read its letters as (Ἦχα, 1Ch.6:43#2; Ἀλεί, 1Ch.8:3#6; Κάιν, Σεὶν, Ἀδίν): when every reading is a guess, Swete writes the form in no lower case, no
 *     verb's ending shapes it (`VERBAL_ENDING`: -μεθα, -ται, -κα, -ουσα, an aorist participle's -σα) and it is a name's by its shape (mid-clause, as above) or, opening a clause, a Hebrew name's (formNameLemma); not an aorist imperative's -ες with the accent before it (Πάρες, Κάθες);
 *   - an adverb in -ιστί of a nation the lexicon names (Ἰουδαϊστί, 2Ch.32:18#5, which TBESG lacks and the rules read as nouns of a made-up lemma; Ἑλληνιστί, Ἑβραϊστί): the adverb, as TBESG spells it (`nationAdverb`), unless the listing already has it under the form's own spelling.
 * A word the junk rule took for a name (`guessedName`) is not asked: the rule's own readings are its answer.
 */
export function gapReadings(candidates: readonly WordCandidate[], form: string, ref: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>, context: CompleteContext, notes: readonly string[] = []): WordCandidate[] {
  const out: WordCandidate[] = [];
  const letters = bareOf(form);
  const has = (lemma: string, morph: string): boolean => candidates.some((c) => c.lemma === lemma && c.morph === morph) || out.some((c) => c.lemma === lemma && c.morph === morph);
  const add = (lemma: string, morph: string, via: string, source?: 'form'): void => {
    if (!has(lemma, morph)) out.push(source ? { ...beside(lemma, morph, via), source } : beside(lemma, morph, via));
  };
  // a noun in -εύς: the plural's three cases are one form
  if (/εισ$/.test(letters)) {
    for (const c of candidates) {
      if (!/^N-[NAV]PM$/.test(c.morph) || !bareOf(c.lemma).endsWith('ευσ') || letters !== `${bareOf(c.lemma).slice(0, -3)}εισ`) continue;
      for (const k of 'NAV') add(c.lemma, `N-${k}PM`, VIA_EUS_PLURAL);
    }
  }
  // a noun in -ιεύς that Swete writes -εεύς (ἁλεεῖς, Isa.19:8#4, Jer.16:16#5, Eze.47:10#4: TBESG says 'ἁλεεύς (Rec. ἁλιεύς, the older form)'): the lexicon's noun, in each case its ending has (story mw-u2w5klk.775)
  for (let i = letters.indexOf('εε'); i > 0; i = letters.indexOf('εε', i + 1)) {
    const lemma = parser.lexicon.get(`${letters.slice(0, i)}ιευσ`)?.find((e) => /N-M/.test(e.pos))?.lemma;
    if (lemma) for (const code of codesOf(EUS_ENDINGS, letters.slice(i + 1), false)) add(lemma, `N-${code}`, VIA_EUS_SPELLED);
  }
  // a measure TBESG heads as a contracted noun
  for (const [lemma, headed] of MEASURES_IN_EUS) {
    const stem = bareOf(lemma).slice(0, -3);
    if (!letters.startsWith(stem) || !(parser.lexicon.get(bareOf(headed)) ?? []).some((e) => e.lemma === headed && /N-M/.test(e.pos))) continue;
    for (const code of codesOf(EUS_ENDINGS, letters.slice(stem.length), false)) add(lemma, `N-${code}`, VIA_MEASURE_EUS);
  }
  // an adverb in -ιστί of a nation the lexicon names (Ἰουδαϊστί, 2Ch.32:18#5; Ἑλληνιστί, Ἑβραϊστί): TBESG has the last two, as adverbs, and not the first; the rules read the letters as a noun of a stem they make up
  // (story mw-u2w5klk.803, .794). The adverb is the lemma, written as the lexicon writes it: a capital, the breathing, a diaeresis on the ι after a vowel, the accent on the last syllable.
  const nation = /^(.+)ιστι$/.exec(letters)?.[1];
  if (nation && !candidates.some((c) => c.morph === 'ADV' && bareOf(c.lemma) === letters) && /^[\p{Script=Greek}]+$/u.test(form.normalize('NFC')) && ['ιοσ', 'ικοσ', ''].some((e) => (parser.lexicon.get(`${nation}${e}`) ?? []).some((x) => /[NG]:[NA]/.test(x.pos) && isCapital(x.lemma)))) {
    add(nationAdverb(form), 'ADV', VIA_ADVERB_IN_ISTI);
  }
  // a noun in the Hebrew plural -ίμ (story mw-u2w5klk.807, a fold of .740): the rules read χερουβίμ in the cases and numbers the New Testament shows of other nouns, so a form's own case or number is not among them (the genitive plural masculine of
  // χερουβείν, Exo.25:19#29). The lemma is the form's own letters (ει and ι are one letter, and -είν is -ίμ) and ends in a letter no Greek word ends in: every case, number and gender of it, beside the others
  const spelledAs = (s: string): string => s.replaceAll('ει', 'ι');
  const hebrewEnd = (s: string): boolean => !/[αεηιουωνρσςξψ]$/.test(s);
  for (const lemma of new Set(candidates.filter((c) => !c.hidden && c.morph.startsWith('N-') && !isCapital(c.lemma)).map((c) => c.lemma))) {
    const own = spelledAs(bareOf(lemma));
    // (the Hebrew plural -ίμ alone: αἰλάμ has its cases from `shapeReadings`' `unbreathed`, and ἀριήλ, the altar hearth, keeps the readings the rules give, 2Sa.23:20#17)
    if (!own.endsWith('ιμ') || !hebrewEnd(own) || [...own].length < 4) continue;
    if (own !== spelledAs(letters) && !(own.endsWith('ιμ') && spelledAs(letters).replace(/ιν$/, 'ιμ') === own)) continue;
    for (const g of 'MFN') for (const n of 'SP') for (const k of 'NGDAV') add(lemma, `N-${k}${n}${g}`, VIA_INDECLINABLE_SLOTS);
  }
  // the perfect active participle's -ότα is the masculine accusative singular as well as the neuter plural (εἰδότα, 2Ch.2:14#13: story mw-u2w5klk.804)
  if (/οτα$/.test(letters)) for (const c of candidates) if (/^V-RAP-[NAV]PN$/.test(c.morph) && !c.hidden) add(c.lemma, 'V-RAP-ASM', VIA_PERFECT_PARTICIPLE_ASM);
  // (a capital that opens a clause says nothing, Swete capitalises it whatever it is: only a name the listing's own rules already read from the form, below)
  const mid = context.capital?.(ref) === true;
  if (!(mid || context.opening?.(ref)) || !isCapital(form) || !/^[\p{Script=Greek}]+$/u.test(form.normalize('NFC')) || [...form.normalize('NFC')].length < 3) return out;
  const lemma = form.normalize('NFD').replaceAll('̀', '́').normalize('NFC');
  const own = candidates.filter((c) => c.morph.startsWith('N-') && isCapital(c.lemma) && plain(c.lemma) === plain(form));
  // (a name in -αα or -αε, which no Greek word ends in, and in -ες after a consonant: Σεμάα, Σάγαε, Ἰωάζαε, Κέδες, story mw-u2w5klk.802)
  const shaped = (formNameLemma(form) !== undefined && !/οι$/.test(letters)) || /[^αεηιουω]α$/.test(letters) || /(αα|αε)$/.test(letters) || /[^αεηιουω]εσ$/.test(letters);
  // a name in -ας that Swete writes with a final α (Νεεμία for Νεεμίας, Neh.1:1#2; story mw-u2w5klk.809): Morpheus reads the form as the vocative of the name alone, and the listing offers no case besides: the name's other cases of the one form
  if (/α$/.test(letters)) {
    for (const c of candidates) {
      if (c.source !== 'morpheus' || c.morph !== 'N-VSM' || !isCapital(c.lemma) || bareOf(c.lemma) !== `${letters}σ`) continue;
      for (const k of 'NGDA') add(c.lemma, `N-${k}SM`, VIA_NAME_IN_AS, 'form');
    }
  }
  // a plural people's name in -εῖς that no lexicon has (Ἀμαζονεῖς, 2Ch.14:15#6: the listing's name reads it in the singular alone): the plural of a noun in -εύς, in the three cases its ending has (story mw-u2w5klk.781)
  if (mid && !context.lowerCase?.(form) && /[^αεηιουω]εισ$/.test(letters) && [...letters].length >= 5 && /^[\p{Script=Greek}]+$/u.test(form.normalize('NFC')) && /ει\u0342ς$/.test(form.normalize('NFD'))
    && candidates.every((c) => c.morph.startsWith('N-') && isCapital(c.lemma) && c.source !== 'form' && !bareOf(c.lemma).endsWith('ευσ'))) {
    const people = form.normalize('NFC').replace(/εῖς$/, 'εύς');
    for (const k of 'NVA') add(people, `N-${k}PM`, VIA_NAME_EUS_PLURAL, 'form');
  }
  const everyCase = (via: string): void => {
    for (const g of 'MF') for (const k of 'NGDAV') add(lemma, `N-${k}S${g}`, via, 'form');
  };
  // a guess of the rules or Morpheus's, never a reading the lexicon or the New Testament gives or a name's own reading the listing made
  // (a `name` reading under the form's letters less a final ν is a guess at the form too: Ἀσάν, 1Ch.6:59#3, read as TAGNT's Ἀσά; not another spelling of the name, Ἰωβέλ for Ἰωβήλ, which TAGNT gives the masculine; story mw-u2w5klk.802)
  // (an analogy's reading is a guess at a stem too where the form has a Hebrew name's ending, Ἀρειά as Ἄρειος Πάγος, Ἁγαβά as Ἄγαβος; and a `name` reading, which the listing made from a lemma another candidate gave, is the guess of that
  // candidate: Λώτ for Λωτάν, Βάαλ for Βαάρ, Ἤρ for Ἠρά, whose `rule:` reading has the lemma. Not TAGNT's own spelling of the name, a reading with no `rule:` behind it (Ἰσαχάρ for Ἰσσαχάρ), nor the name's own letters with another accent
  // (Ἐλεάζαρ for Ἐλεαζάρ); story mw-u2w5klk.844)
  const ruleLemmas = new Set(candidates.filter((c) => !c.source && !c.beside && c.via?.[0]?.startsWith('rule:') === true).map((c) => c.lemma));
  const hebrewShape = formNameLemma(form) !== undefined;
  // (the name's own letters with another accent or another vowel for a vowel is its spelling, no other name: Ἐλεάζαρ, Ἰωβέλ for Ἰωβήλ, which TAGNT gives the masculine)
  const vowelPattern = (s: string): string => s.replace(/[αεηιουω]/g, 'V');
  const variantSpelling = (lemma: string): boolean => bareOf(lemma).length === letters.length && vowelPattern(bareOf(lemma)) === vowelPattern(letters);
  const guess = (c: WordCandidate): boolean =>
    c.source === 'morpheus' || c.beside === true || (!c.source && c.via?.[0]?.startsWith('rule:') === true)
    || (hebrewShape && (c.analogy === true || (!c.source && c.via?.[0]?.startsWith('analogy:') === true)))
    || (c.source === 'name' && (letters === `${bareOf(c.lemma)}ν` || (ruleLemmas.has(c.lemma) && !variantSpelling(c.lemma))));
  // (a word with a verb among its readings: Swete's capital opens a quotation's verb, Κέχρικά, Ἀναστάσα, which the junk rule above and the name rules before it read; only a form no verb's ending shapes, that Swete writes in
  // no lower case, with the readings all a guess, and a Hebrew name's by its shape where it opens a clause, and not an aorist imperative's -ες with the accent before it (Πάρες, Κάθες): Ἦχα, 1Ch.6:43#2; Ἀλεί, 1Ch.8:3#6, an acute on the last syllable no ἀλέω has; story mw-u2w5klk.803, .799)
  const verbs = candidates.filter((c) => c.morph.startsWith('V-'));
  // (story mw-u2w5klk.844: a name in -ία or -ιά (Σαρουία, beside σαρόω) and in -εῖς after a consonant, accented there and no aorist participle's -θείς (Ῥαφείς), is a name's shape beside guesses as a Hebrew one is; and a capital that opens a
  // clause or stands mid-clause with a Hebrew name's ending (formNameLemma: Ἁνάν, Ἰωάν) says the name where the rules read it as another's)
  // (the case the preposition before the word takes, when no reading fits it: Μακεδών after ἐκ, a genitive, with the nominative alone)
  const owedCases = notes.some((n) => /no reading fits/.test(n)) ? [...(/takes the ([^;:]*?);/.exec(notes.find((n) => /no reading fits/.test(n)) ?? '')?.[1] ?? '').matchAll(/(genitive|dative|accusative)/g)].map((m) => ({ genitive: 'G', dative: 'D', accusative: 'A' })[m[1] as 'genitive']) : [];
  const nameShaped = shaped || /ι[\u0300\u0301]?α[\u0300\u0301]?$/.test(form.normalize('NFD').toLowerCase()) || (/[^αεηιουωθ]εισ$/.test(letters) && LAST_SYLLABLE_ACCENTED.test(form.normalize('NFD').replace(/ς$/, '')));
  // (at a clause's start the capital says nothing: a word the rules read as the very word with another accent (ᾠδή for ᾨδὴ) or a name of the same consonants (Ἐφραίμ for Ἐφράιμ, Ἠσαῦ for Ἠσαύ) is no new name)
  const consonants = (t: string): string => t.replace(/[αεηιουω]/g, '');
  const knownWord = !mid && candidates.some((c) => bareOf(c.lemma) === letters || (isCapital(c.lemma) && c.morph.startsWith('N-') && consonants(bareOf(c.lemma)) === consonants(letters)));
  const named = mid ? (verbs.length > 0 ? nameShaped : shaped) : hebrewShape && !knownWord;
  const besideVerbs = verbs.length > 0 && !context.lowerCase?.(form) && !VERBAL_ENDING.test(letters) && verbs.every((c) => plain(c.lemma) !== plain(form)) && !(/εσ$/.test(letters) && !LAST_SYLLABLE_ACCENTED.test(form.normalize('NFD'))) && candidates.every(guess) && own.length === 0 && named;
  if (verbs.length > 0 && !besideVerbs) return out;
  if (besideVerbs) {
    everyCase(VIA_NAME_OF_ITS_SHAPE);
    return out;
  }
  // a word no rule, lexicon or Morpheus reads at all (Νάγαι, Ἁσουβέ, Βαιθλάδεν, Σάμαν, Ῥεμέλε; story mw-u2w5klk.844): Swete writes the form in no lower case, a verb's ending does not shape it and it is no nominative in -ς (a Greek name's
  // is read by `formNameReadings`): a name, the form as the lemma in every case of both genders, or the Greek name's own readings where the form has them (Βαναία, Ezr.10:35#1, as at 10:30#7) and no Hebrew shape
  if (candidates.length === 0) {
    if (context.lowerCase?.(form) || VERBAL_ENDING.test(letters) || /σ$/.test(letters) || (ZERO_VERBAL_ENDING.test(letters) && !hebrewShape)) return out;
    // (a word that opens a clause is read only by an ending no verb has: a Hebrew name's, -αα, -αε, -αν after a consonant (Σάμαν), and a Greek name's -ία or -ιά (Βαναία, Ezr.10:35#1, the first word of its verse): the perfect participle's -υῖα excepted)
    // (-η after a consonant too (Σέλη, 1Ch.11:39#1), but not the aorist passive's -θη nor a form that opens with a vowel, an augment's)
    const openedByName = hebrewShape || /(αα|αε)$/.test(letters) || /[^αεηιουω]αν$/.test(letters) || (/[^υ]ια$/.test(letters) && !/ι\u0342α/.test(form.normalize('NFD'))) || (/[^αεηιουωθ]η$/.test(letters) && !/^[αεηιουω]/.test(letters));
    if (!mid && !openedByName) return out;
    const readings = shaped || hebrewShape ? [] : formNameReadings(form);
    for (const n of readings) add(n.lemma, n.morph, VIA_NAME_OF_ITS_SHAPE, 'form');
    // (not beside a Greek name's -ία, whose readings are all of the name: the same as the form's other places have, Βαναία, Ezr.10:30#7 and 10:35#1)
    if (readings.length === 0 || !/ια$/.test(letters)) everyCase(VIA_NAME_OF_ITS_SHAPE);
    return out;
  }
  if (named && own.length === 0 && candidates.every(guess)) {
    // (the common noun's lemma has no breathing, αιλάμ for Αἰλὰμ, Eze.32:24#2: its letters are the form's, story mw-u2w5klk.669)
    const common = candidates.some((c) => c.morph.startsWith('N-') && !isCapital(c.lemma) && bareOf(c.lemma) === letters);
    // (a form Swete writes in lower case too: a Hebrew name's own letters where every reading is a noun's guess and no word's: Ἀραβά, the Arabah, 2Ki.14:25#13 beside the plain ἀραβά; a quotation's opening particle or verb is not one)
    const hebrewNouns = hebrewShape && candidates.every((c) => c.morph.startsWith('N-'));
    if (!context.lowerCase?.(form) || common || hebrewNouns) everyCase(VIA_NAME_OF_ITS_SHAPE);
  } else if (mid && shaped && own.length > 0 && (own.every((c) => c.source === 'form' || c.source === 'morpheus') || (owedCases.length > 0 && !own.some((c) => owedCases.includes(c.morph[2])) && own.every((c) => /^N-.S/.test(c.morph))))) {
    // (or the only reading the New Testament shows of a name is the one case the preposition before it does not take: Μακεδών, 2Ki.23:30#9, after ἐκ; story mw-u2w5klk.844)
    everyCase(VIA_NAME_OF_ITS_SHAPE);
  } else if (!mid && shaped && own.length > 0 && own.every((c) => c.source === 'form' || c.source === 'morpheus')) {
    everyCase(VIA_NAME_OF_ITS_SHAPE);
  }
  if (/[αεηοω]ασ$/.test(letters) && !LAST_SYLLABLE_ACCENTED.test(form.normalize('NFD').replace(/ς$/, '')) && own.some((c) => c.morph === 'N-GSM' && c.source === 'form')) {
    for (const morph of ['N-DSM', 'N-ASM']) add(lemma, morph, VIA_NAME_ACCUSATIVE, 'form');
  }
  // an indeclinable name in one gender
  for (const named of new Set(candidates.filter((c) => c.source === 'name' && c.morph.startsWith('N-') && isCapital(c.lemma) && bareOf(c.lemma) === letters).map((c) => c.lemma))) {
    const genders = new Set(candidates.filter((c) => c.lemma === named && c.morph.startsWith('N-')).map((c) => c.morph.slice(-1)));
    if (genders.size !== 1) continue;
    // (TAGNT lists Ἀβιά in the masculine alone, and Abijah is a woman too, 1Ch.2:24#14: a feminine gives the masculine and a masculine in -α the feminine; story mw-u2w5klk.802)
    // (a masculine in -α, or in -ιά with the accent on the α, alone: the rest are men's, Ἀδάμ, Ἐνώχ, Καϊνάν, and keep the gender TAGNT gives them; a Greek name in -ία has its accent on the ι)
    const other = genders.has('F') ? 'M' : genders.has('M') && (/[^αεηιουω]α$/.test(letters) || (/ια$/.test(letters) && LAST_SYLLABLE_ACCENTED.test(form.normalize('NFD')))) ? 'F' : undefined;
    if (other) for (const k of 'NGDAV') add(named, `N-${k}S${other}`, VIA_NAME_OTHER_GENDER, 'form');
  }
  // a name in the Hebrew plural -ίμ, -είμ or -είν (Βααλείμ, Χεττιείν, Ῥαφαείν): the plural in every case, masculine, feminine and neuter, beside the singular it was read as (not -αίμ, Ἐφραίμ: a place)
  if (/(ειμ|ειν|[^αεηιουω]ιμ)$/.test(letters) && (own.length > 0 || out.some((c) => c.lemma === lemma))) {
    for (const g of 'MFN') for (const k of 'NGDAV') add(lemma, `N-${k}P${g}`, VIA_NAME_HEBREW_PLURAL, 'form');
  }
  return out;
}

export const VIA_COMMON_OF_NAME = 'a common word the name\'s letters also spell: the name\'s readings, in each case, under the lower-case lemma (a form in lower case is the common word\'s)';
export const VIA_NAME_ONE_FORM = 'a name Swete writes with one form in every case (Ἠλειού for Ἡλίας): the lexicon\'s name in the cases its genitive reading lacks';

const hasMark = (s: string): boolean => /[\u0300\u0301\u0342]/.test(s.normalize('NFD'));
/** The form as a name's lemma: its grave an acute, and a breathing only on its first vowel (a diphthong's second letter bears it: Αἰτάν; Swete's Θἐκώ, Jos.15:59#13, has one on the ε: a misprint; a ρ may carry one inside a word). */
const acuteForm = (s: string): string => {
  const units = [...s.normalize('NFD').replaceAll('\u0300', '\u0301').matchAll(/(\p{L})([\u0300-\u036f]*)/gu)];
  const diphthong = units.length > 1 && 'ιυ'.includes(units[1][1].toLowerCase()) && 'αεοηυ'.includes(units[0][1].toLowerCase());
  return units
    .map((m, k) => (k === 0 || (k === 1 && diphthong) || m[1].toLowerCase() === 'ρ' ? m[0] : `${m[1]}${m[2].replace(/[\u0313\u0314]/g, '')}`))
    .join('')
    .normalize('NFC');
};

/**
 * THE rule for a name and the common word its letters spell, and for the cases a name is offered in (story mw-u2w5klk.774, a fold of .466, .680 and .727), run last on every pending word. `mid`: the word's capital is a name's
 * (CompleteContext.capital); `lowerCase`: Swete also writes the form in lower case (a capital on it is then a clause's first word, not a name). What it does, and only what the word lacks:
 *   - an indeclinable name's lemma, which TBESG writes with no accent (Εννων, G21444), takes the accent and breathing of the form that spells it (Ἐννών, Job.42:17#50), its grave an acute, where the form has an accent;
 *   - a form in lower case is a common word's: a name the rules read under a capital lemma (Τύραννος, Εὐοδία, Κυρία, Ἔραστος) is also read under the lower-case lemma, in each parsing the name has from the rules or the New Testament (not the paradigm's), when a reading of the word already
 *     has that lower-case lemma (τύραννος and εὐοδία from Morpheus, κυρία from the rules; a name with no common word among the readings is not given one), and the lower-case lemmas come before the capital ones, which keep their order
 *     (ἐραστῶν: ἐραστής N-GPM (24) before the name Ἔραστος N-GPM (96), the count of lemmas that show the ending, Eze.23:9#8);
 *   - a capital mid-clause that Swete writes in lower case nowhere is a name's: the capital lemmas come before the lower-case ones (Ἀμμών before ἄμμος, Eze.25:2#10; Ἡλίας before ἥλιος);
 *   - a name Swete writes in -ειού or -ιού with the accent on the ου (Ἠλειού, Ἠλειοὺ: 85 words of 1 and 2 Kings) is one form in every case: a capital lemma in -ίας the rules read in the genitive (Ἡλίας N-GSM, i written ei) has its nominative, dative,
 *     accusative and vocative (2Ki.1:3#5, 1:4#20). Another name of that ending (Βαναιού, Ἀβδειού) is the form-name rule's and every case already.
 * The word's order and readings are otherwise as they were; the `added` readings come beside the others, the note only for them.
 */
export function nameVersusCommon(candidates: readonly WordCandidate[], form: string, mid: boolean, lowerCase: boolean): { candidates: WordCandidate[]; added: boolean } {
  let out = [...candidates];
  const letters = bareOf(form);
  const capitalForm = isCapital(form);
  // an indeclinable name's lemma with no accent takes the form's own
  if (capitalForm && hasMark(form)) {
    out = out.map((c) => (c.source === 'name' && isCapital(c.lemma) && !hasMark(c.lemma) && bareOf(c.lemma) === letters ? { ...c, lemma: acuteForm(form) } : c));
  }
  const live = (c: WordCandidate): boolean => !c.hidden && c.morph.startsWith('N-');
  const added: WordCandidate[] = [];
  const owns = (lemma: string, morph: string): boolean => out.some((c) => c.lemma === lemma && c.morph === morph) || added.some((c) => c.lemma === lemma && c.morph === morph);
  if (!capitalForm) {
    // the common word under the name's readings
    for (const c of out) {
      if (!live(c) || c.beside || !isCapital(c.lemma) || c.source === 'form' || c.source === 'name') continue;
      const common = lowerFirst(c.lemma);
      if (common !== c.lemma.normalize('NFC') && out.some((x) => !x.hidden && x.lemma === common && x.morph.startsWith('N-')) && !owns(common, c.morph)) added.push(beside(common, c.morph, VIA_COMMON_OF_NAME));
    }
  } else if (mid && !lowerCase && /ου$/.test(letters) && formNameLemma(form) !== undefined) {
    // Elijah's one form in every case
    const stem = letters.slice(0, -2).replaceAll('ει', 'ι');
    for (const c of [...out]) {
      if (!live(c) || c.morph !== 'N-GSM' || !isCapital(c.lemma) || c.source || !/ασ$/.test(bareOf(c.lemma)) || bareOf(c.lemma).slice(0, -2) !== stem) continue;
      for (const k of 'NDAV') if (!owns(c.lemma, `N-${k}SM`)) added.push({ ...beside(c.lemma, `N-${k}SM`, VIA_NAME_ONE_FORM), source: 'form' });
    }
  }
  out = [...out, ...added];
  // the order: a form in lower case leads with the common words, a capital that is a name's with the names
  const named = (c: WordCandidate): boolean => isCapital(c.lemma);
  if (!capitalForm) out = [...out.filter((c) => !named(c)), ...out.filter(named)];
  else if (mid && !lowerCase) out = [...out.filter(named), ...out.filter((c) => !named(c))];
  return { candidates: out, added: added.length > 0 };
}

/**
 * A form ending in a circumflex η is an adjective in -ής, -ές (ψευδῆ, ἀληθῆ: the accusative singular of the masculine and feminine, the plural of the neuter), never the plural in -η of the noun in -ος that shares its stem
 * (ψεῦδος: ψεύδη, accented on the stem), though the rules count the noun's lemmas first (story mw-u2w5klk.661: Eze.13:6#2, 13:9#11, 13:23#3). Where a noun in -ος and an adjective in -ης of the same stem are both candidates, the adjective's
 * readings come first, the ones in the case, number and gender of a noun reading first of them, and nothing is dropped. Any other form keeps its order.
 */
function accentedAdjectiveFirst(candidates: readonly WordCandidate[], form: string): WordCandidate[] {
  if (!/η\u0342$/u.test(form.normalize('NFD'))) return [...candidates];
  const nouns = candidates.filter((c) => c.morph.startsWith('N-') && /οσ$/.test(bareOf(c.lemma)));
  const stems = new Set(nouns.map((c) => bareOf(c.lemma).slice(0, -2)));
  const adjective = (c: WordCandidate): boolean => c.morph.startsWith('A-') && /ησ$/.test(bareOf(c.lemma)) && stems.has(bareOf(c.lemma).slice(0, -2));
  if (!candidates.some(adjective)) return [...candidates];
  const same = (c: WordCandidate): boolean => nouns.some((n) => cngOf(n.morph) === cngOf(c.morph));
  const lead = candidates.filter((c) => adjective(c) && same(c));
  const rest = candidates.filter((c) => adjective(c) && !same(c));
  return [...lead, ...rest, ...candidates.filter((c) => !adjective(c))];
}

/** The names the New Testament lists under two or more spellings ('Μωϋσῆς, Μωσῆς', TAGNT's lemma), of a parser's ntPos; read once for each. */
const TWO_SPELLINGS = new WeakMap<object, string[]>();
const twoSpellingNames = (ntPos: ReadonlyMap<string, unknown>): string[] => {
  let names = TWO_SPELLINGS.get(ntPos);
  if (!names) TWO_SPELLINGS.set(ntPos, (names = [...ntPos.keys()].filter((l) => l.includes(', '))));
  return names;
};

/** A reflexive's person is its lemma's: σεαυτοῦ is the second person (F-2), ἐμαυτοῦ the first. ἑαυτοῦ is every person in the plural and is left alone. By NFC lemma. */
const REFLEXIVE_PERSON: ReadonlyMap<string, string> = new Map([['σεαυτοῦ', '2'], ['σαυτοῦ', '2'], ['ἐμαυτοῦ', '1']].map(([l, p]) => [l.normalize('NFC'), p]));
export const VIA_REFLEXIVE = 'the reflexive of its own person: σεαυτοῦ is the second person, ἐμαυτοῦ the first (the ending rules learned the case from ἑαυτοῦ, the third)';

/** At most this many readings of the rules' guess for a form with no ending are listed; more are junk (στρέμμα came with about 40). */
export const MAX_NO_ENDING = 6;

/** The rules' reading of a form that is its own stem: `rule: στρεμμα- as στρεμμα-`, no ending on either side, which any lemma the New Testament shows with none gives to any form. */
const NO_ENDING_RULE = /^rule: (\S+)- as \1-(?: \(|,)/;

/** The letters a form can end in (bare, final sigma σ) for each case, number and gender of a noun or adjective: a masculine nominative has a sigma, a nu or a rho, not an -α. Generous: it only turns away the impossible. */
const FINAL_LETTERS: Readonly<Record<string, RegExp>> = {
  NSM: /[σνρξψ]$/, VSM: /[σνρξψεα]$/, ASM: /[να]$/, GSM: /[υσ]$/, DSM: /[ιηωα]$/,
  NSF: /[ηασρνξψ]$/, VSF: /[ηασρνξψ]$/, ASF: /[να]$/, GSF: /σ$/, DSF: /[ιηωα]$/,
  NSN: /[νασιυρ]$/, VSN: /[νασιυρ]$/, ASN: /[νασιυρ]$/, GSN: /[υσ]$/, DSN: /[ιηωα]$/,
  NPM: /[ισ]$/, VPM: /[ισ]$/, APM: /σ$/, GPM: /ν$/, DPM: /[σιν]$/,
  NPF: /[ισ]$/, VPF: /[ισ]$/, APF: /σ$/, GPF: /ν$/, DPF: /[σιν]$/,
  NPN: /[αη]$/, VPN: /[αη]$/, APN: /[αη]$/, GPN: /ν$/, DPN: /[σιν]$/,
};

/** Whether two readings are the cases of one neuter's one form: the same lemma and parsing but for the case, which is in each the nominative, the accusative or the vocative of a neuter. */
function neuterSisters(a: WordCandidate, b: WordCandidate): boolean {
  const x = cngOf(a.morph);
  const y = cngOf(b.morph);
  return a.lemma === b.lemma && x !== undefined && y !== undefined && x !== y && x[2] === 'N' && y[2] === 'N' && x[1] === y[1] && 'NAV'.includes(x[0]) && 'NAV'.includes(y[0]) && withCng(a.morph, y) === b.morph;
}

/** Whether two readings are the one form of an adjective in -ων with two endings: the same lemma, an A- reading in the nominative singular, one the masculine and the other the feminine. */
function twoEndingSisters(a: WordCandidate, b: WordCandidate): boolean {
  return a.lemma === b.lemma && /^A-NS[MF]$/.test(a.morph) && /^A-NS[MF]$/.test(b.morph) && a.morph !== b.morph && /ων$/.test(bareOf(a.lemma));
}

/** The readings a twin (one the listing made of another: VIA_VOCATIVE, VIA_NOMINATIVE, VIA_NEUTER_PLURAL, VIA_FEMININE_PLURAL, VIA_TWO_ENDING, VIA_INDECLINABLE) is made of; undefined for any other reading. */
function twinBases(c: WordCandidate): string[] | undefined {
  const cng = cngOf(c.morph);
  if (!cng) return undefined;
  switch (c.via?.[0]) {
    case VIA_VOCATIVE: return [withCng(c.morph, `N${cng.slice(1)}`)];
    case VIA_NOMINATIVE: return [withCng(c.morph, `V${cng.slice(1)}`)];
    case VIA_NEUTER_PLURAL: return [withCng(c.morph, 'APN')];
    case VIA_FEMININE_PLURAL: return [withCng(c.morph, 'NSF'), withCng(c.morph, 'VSF')];
    case VIA_TWO_ENDING: return [withCng(c.morph, `${cng.slice(0, 2)}M`)];
    // every case an indeclinable noun has is made of a genitive or a dative of its gender
    case VIA_INDECLINABLE: return [`N-GS${cng[2]}`, `N-DS${cng[2]}`];
    // a neuter's other cases (nominalTwinReadings), a plural vocative's nominative's base: the vocative
    case VIA_NOMINAL_TWIN: return cng[2] === 'N' ? [...'NAV'].filter((k) => k !== cng[0]).map((k) => withCng(c.morph, `${k}${cng.slice(1)}`)) : [withCng(c.morph, `V${cng.slice(1)}`)];
    default: return undefined;
  }
}

/**
 * THE judge of a reading's parsing (story mw-u2w5klk.450, a fold of .442, .443, .451 and the junk of Judges 5; `madeUp` judges the lemma): a reading that is not the form's is `hidden`, still a candidate
 * (a choice an earlier session wrote that names it still settles its word), not printed in the listing (pending.ts). Which: a reflexive's person other than its lemma's (the rules read σεαυτῇ as σεαυτοῦ F-3DSF
 * from ἑαυτῇ; the second person F-2DSF is added beside it); and, for a form that is its own stem (ἀπάνωθεν, στρέμμα, ἑπτακόσιοι: the rules give such a form every reading a lemma with no ending has), a
 * parsing whose case, number and gender the form's last letter cannot end (FINAL_LETTERS), a degree its letters do not make, and, past MAX_NO_ENDING listed, the least supported. Never the last reading a word has.
 * `form` is in any spelling.
 */
export function junkReadings(word: PendingWord, form: string, lexicon?: Lexicon): PendingWord {
  const bare = bareOf(form);
  const hide = new Set<WordCandidate>();
  const adds: WordCandidate[] = [];
  for (const c of word.candidates) {
    const person = REFLEXIVE_PERSON.get(c.lemma.normalize('NFC'));
    const m = /^F-([123])(.+)$/.exec(c.morph);
    if (c.hidden || !person || !m || m[1] === person) continue;
    hide.add(c);
    const morph = `F-${person}${m[2]}`;
    if (!word.candidates.some((x) => x.lemma === c.lemma && x.morph === morph) && !adds.some((x) => x.morph === morph)) adds.push(beside(c.lemma, morph, VIA_REFLEXIVE));
  }
  // an iota subscript before the final ν (ὁρᾷν, ζῇν, Eze.41:6#24) is a verb's: no declined word ends so, but the rules' endings are read with the subscript dropped (bareOf), so ὁρᾷν came with ὅρος A-ASF, a lemma TBESG gives no part of speech (story mw-u2w5klk.667)
  if (/\u0345ν$/u.test(form.normalize('NFD'))) {
    for (const c of word.candidates) if (!c.hidden && !c.source && !c.morph.startsWith('V-') && caseOf(c.morph) !== undefined) hide.add(c);
  }
  // a noun, adjective or adverb the rules read from a stem that is the whole form; not a name or a loan word that does not decline (Ἐφραίμ, ἐφούδ: every case is its one form), which ends in no letter a declined word ends in
  // (TBESG heads such a word with a name's N:N: οἰφί, μάν, δαβείρ)
  const name = (c: WordCandidate): boolean => isCapital(c.lemma) || (lexicon?.get(bareOf(c.lemma)) ?? []).some((e) => e.lemma === c.lemma && e.pos.startsWith('N:'));
  const noEnding = (c: WordCandidate): boolean => !c.hidden && !c.source && !c.beside && /^(N-|A-|ADV)/.test(c.morph) && !name(c) && NO_ENDING_RULE.exec(c.via?.[0] ?? '')?.[1] === bare;
  // a stem that is the whole lemma of a lemma no lexicon gives a part of speech, or only another's (the form itself or its respelling), is no conjunction, preposition, particle or verb either (story mw-u2w5klk.631: γένημα came with CONJ, PREP, COND, V-PAI-1S;
  // συνγυμνασίᾳ, 94 readings): only a noun's, an adjective's or an adverb's reading of it is one of the rules' guesses worth listing
  for (const c of word.candidates) {
    if (c.hidden || c.source || /^(N-|A-|ADV)/.test(c.morph) || isCapital(c.lemma)) continue;
    const stem = NO_ENDING_RULE.exec(c.via?.[0] ?? '')?.[1];
    if (stem === undefined || stem !== bareOf(c.lemma)) continue;
    // the lemma has no part of speech in the lexicon, or only a noun's, an adjective's or a verb's that is not this reading's (γένημα is a noun: no CONJ, no V-PAI-1S)
    const heads = (lexicon?.get(stem) ?? []).filter((e) => e.lemma === c.lemma && e.pos).map((e) => /^G:([A-Z]+)/.exec(e.pos)?.[1]);
    if (heads.every((h) => h !== undefined && ['N', 'A', 'V', 'ADV'].includes(h)) && !heads.includes(posOf(c.morph))) hide.add(c);
  }
  if (/[αεηιουωνρσξψ]$/.test(bare) && word.candidates.some(noEnding)) {
    const subscripted = /\u0345$/u.test(form.normalize('NFD'));
    const off = (c: WordCandidate): boolean => c.hidden === true || hide.has(c);
    const unfit = (c: WordCandidate): boolean => {
      if (/-[CS]$/.test(c.morph) && !DEGREE_ENDING.test(bare)) return true;
      const cng = cngOf(c.morph);
      // a last letter with an iota subscript (μαλακίᾳ, κουρᾷ) is a dative singular: the rules read it with the subscript dropped, as any case of the stem, and the dative lost its place to the best supported (story mw-u2w5klk.845)
      if (cng !== undefined && subscripted && cng[0] !== 'D') return true;
      return cng !== undefined && !FINAL_LETTERS[cng]?.test(bare);
    };
    for (const c of word.candidates) if (noEnding(c) && unfit(c)) hide.add(c);
    // a reading made of another's (the vocative of a nominative plural) goes with it
    const prune = (): void => {
      for (const t of word.candidates) {
        const bases = off(t) || !t.beside || t.source ? undefined : twinBases(t);
        // a neuter's twins are made of the readings the word had, not of each other (nominalTwinReadings): one made of a reading hidden is hidden with it
        const twin = t.via?.[0] === VIA_NOMINAL_TWIN;
        if (bases && !word.candidates.some((c) => !off(c) && c.lemma === t.lemma && bases.includes(c.morph) && !(twin && c.via?.[0] === VIA_NOMINAL_TWIN))) hide.add(t);
      }
    };
    // at most MAX_NO_ENDING of the rules' readings, the best supported first; and, for a word with nothing else to read (no other lemma's, not Morpheus's of another), at most that many listed in all
    const base = new Set(hide);
    const fitting = word.candidates.filter((c) => noEnding(c) && !base.has(c));
    const lemmas = new Set(word.candidates.filter(noEnding).map((c) => c.lemma));
    const alone = word.candidates.every((c) => off(c) || noEnding(c) || (c.source === 'morpheus' && lemmas.has(c.lemma)) || twinBases(c) !== undefined);
    for (let keep = Math.min(fitting.length, MAX_NO_ENDING); keep >= 1; keep--) {
      hide.clear();
      base.forEach((c) => hide.add(c));
      // the cases of a neuter are one form: a reading kept keeps its sisters (ἀκατασκεύαστος A-ASN and its A-NSN, A-VSN), so the twin guard sees them together (story mw-u2w5klk.630)
      const kept = fitting.slice(0, keep);
      // and so are the masculine's and the feminine's nominative of an adjective in -ων (φιλελεήμων A-NSM and A-NSF: story mw-u2w5klk.699)
      fitting.slice(keep).filter((c) => !kept.some((k) => neuterSisters(k, c) || twoEndingSisters(k, c))).forEach((c) => hide.add(c));
      prune();
      if (!alone || word.candidates.filter((c) => !off(c)).length <= MAX_NO_ENDING) break;
    }
    if (fitting.length === 0) prune();
  }
  // a word the hiding would leave with nothing to read keeps what it had
  if (adds.length === 0 && word.candidates.every((c) => c.hidden || hide.has(c))) hide.clear();
  if (hide.size === 0 && adds.length === 0) return word;
  const notes = word.notes.includes(NOTE_COMPLETED) ? word.notes : [...word.notes, NOTE_COMPLETED];
  return { ...word, candidates: [...word.candidates.map((c) => (hide.has(c) ? { ...c, hidden: true as const } : c)), ...adds], notes };
}

/** The articles' forms, bare, with the cases, numbers and genders each is. */
const ARTICLE_FORMS: Readonly<Record<string, readonly string[]>> = {
  ο: ['NSM'], η: ['NSF'], το: ['NSN', 'ASN'], οι: ['NPM'], αι: ['NPF'], τα: ['NPN', 'APN'], του: ['GSM', 'GSN'], τησ: ['GSF'], τω: ['DSM', 'DSN'], τη: ['DSF'], τον: ['ASM'], την: ['ASF'],
  τουσ: ['APM'], τασ: ['APF'], των: ['GPM', 'GPF', 'GPN'], τοισ: ['DPM', 'DPN'], ταισ: ['DPF'],
};

/** The article's readings ('DSF', 'NPN' and 'APN') when the word before `ref` is one, undefined for another word or the first of a verse. */
function articleBefore(ref: string, formOf: (ref: string) => string): readonly string[] | undefined {
  const at = /#(\d+)$/.exec(ref);
  if (!at || Number(at[1]) < 2) return undefined;
  return ARTICLE_FORMS[bareOf(formOf(ref.replace(/#\d+$/, `#${Number(at[1]) - 1}`)) ?? '')];
}

/**
 * The same case and number in the article's gender, for each noun Morpheus gives in another gender only (story mw-u2w5klk.449: Morpheus lists ἅλως as N-APF and N-NSF, and τοὺς before it is masculine, which is how
 * Swete has the noun). The article is the word just before; only Morpheus's readings are matched, and only where the article's case and number are the reading's own.
 */
function articleGender(candidates: readonly WordCandidate[], ref: string, formOf: (ref: string) => string): WordCandidate[] {
  // only a noun of Morpheus's has the word before it asked for
  if (!candidates.some((c) => c.source === 'morpheus' && c.morph.startsWith('N-'))) return [];
  const article = articleBefore(ref, formOf);
  if (!article) return [];
  const out: WordCandidate[] = [];
  for (const c of candidates) {
    const cng = cngOf(c.morph);
    if (c.source !== 'morpheus' || !cng || !c.morph.startsWith('N-')) continue;
    const genders = article.filter((a) => a.slice(0, 2) === cng.slice(0, 2)).map((a) => a[2]);
    if (genders.length === 0 || genders.includes(cng[2])) continue;
    for (const g of genders) {
      const morph = withCng(c.morph, `${cng.slice(0, 2)}${g}`);
      if (!candidates.some((x) => x.lemma === c.lemma && x.morph === morph) && !out.some((x) => x.lemma === c.lemma && x.morph === morph)) out.push(beside(c.lemma, morph, VIA_ARTICLE));
    }
  }
  return out;
}

/** Whether a lemma is one: TBESG has it with a part of speech (an entry with none is a form it lists, ἀνατολάς under ἀνατολή) or the New Testament shows it. */
const knownLemma = (lemma: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>): boolean => (parser.lexicon.get(bareOf(lemma)) ?? []).some((e) => e.lemma === lemma && e.pos) || parser.ntPos.has(lemma);

/** The ending a verb's stem is cut from when the headword is Morpheus's and TBESG's alike (κρατεύω and ἐγκρατεύομαι differ in the voice only). */
const SIMPLE_VERB_ENDING = /(ομαι|ω|μι)$/;
/** The endings a verb in another conjugation class has (ἱστάω is ἵστημι, σκοπεύω is σκοπέω): cut longest first, so what is left is the stem both share. */
const CLASS_VERB_ENDING = /(ευομαι|αομαι|εομαι|ννυμι|ομαι|ημι|υμι|ευω|αω|εω|οω|ω|μι)$/;

/** The forms a compound's bare letters take, the prefix as it stands before them: elided, εκ as εξ, assimilated (συγ-, ἐγ-), aspirated before a rough breathing (ἀφάλλομαι), the ρ doubled (ἐπιρραντίζω). */
function compoundForms(prefix: string, verb: string, rough: boolean): Set<string> {
  const forms = new Set<string>(VOWEL_LETTERS.includes(verb[0]) ? prefixForms(prefix).map((p) => `${p}${verb}`) : [`${prefix}${verb}`]);
  if (rough && VOWEL_LETTERS.includes(verb[0])) {
    for (const p of prefixForms(prefix)) if (/[πτ]$/.test(p)) forms.add(`${p.slice(0, -1)}${p.endsWith('π') ? 'φ' : 'θ'}${verb}`);
  }
  if (verb[0] === 'ρ') for (const p of prefixForms(prefix)) if (VOWEL_LETTERS.includes(p.slice(-1))) forms.add(`${p}ρ${verb}`);
  const assimilate = (p: string, to: Readonly<Record<string, string>>): void => {
    if (prefix !== p) return;
    for (const [letters, written] of Object.entries(to)) if (letters.includes(verb[0])) forms.add(`${written}${verb}`);
  };
  assimilate('συν', { βπφμψ: 'συμ', γκχξ: 'συγ', λ: 'συλ', σ: 'συσ' });
  assimilate('εν', { βπφμψ: 'εμ', γκχξ: 'εγ', λ: 'ελ' });
  return forms;
}

/**
 * The compound a hyphenated lemma (Morpheus's `ἐκ-κεντέω`) is, as TBESG has it (ἐκκεντέω), the prefix elided or assimilated as it is written; undefined when TBESG has none. Where TBESG has the verb
 * only in another class or voice (story mw-u2w5klk.478: Morpheus's ἀπό-καθιστάω and ἀνά-ἱστάω are ἀποκαθίστημι and ἀνίστημι, ἐν-κρατεύω is ἐγκρατεύομαι, κατά-σκοπεύω κατασκοπέω), the one verb of the
 * same prefix and stem: first with only the voice changed, then the class too (a verb in -ίζω or -άζω is a verb of its own, ἐκσυρίζω is not ἐκ-σύρω); two verbs, or none, give undefined.
 */
function joinedCompound(lemma: string, lexicon: Lexicon): string | undefined {
  const m = /^([^-]+)-([^-]+)$/.exec(lemma.normalize('NFC'));
  if (!m) return undefined;
  const prefix = bareOf(m[1]);
  // Morpheus writes ἐραυνάω for TBESG's ἐρευνάω (ἐκ-ἐραυνάω is ἐξερευνάω)
  const verb = bareOf(m[2]).replace(/^ερα(υν)/, 'ερε$1');
  const rough = m[2].normalize('NFD').slice(0, 3).includes('\u0314');
  for (const f of compoundForms(prefix, verb, rough)) {
    const lemmaOf = verbOf(lexicon, f);
    if (lemmaOf) return lemmaOf;
  }
  for (const ending of [SIMPLE_VERB_ENDING, CLASS_VERB_ENDING]) {
    const stem = verb.replace(ending, '');
    if (stem.length < 2) continue;
    const wanted = compoundForms(prefix, stem, rough);
    const found = new Set<string>();
    for (const [key, entries] of lexicon) {
      if (!wanted.has(key.replace(ending, ''))) continue;
      for (const e of entries) if (isVerbEntry(e) && !e.contracted) found.add(e.lemma);
    }
    if (found.size === 1) return [...found][0];
    if (found.size > 1) return undefined;
  }
  return undefined;
}

/** The mood and person of a finite verb's parsing (V-2AAS-1P is S-1P), for telling a form's one reading from another's. */
const moodPerson = (morph: string): string | undefined => {
  const [, tvm, pn] = morph.split('-');
  return tvm && pn ? `${tvm.slice(-1)}-${pn}` : undefined;
};

/** Whether TBESG or the New Testament has a lemma as an adjective (TBESG's G:A, G:A-NUI, 'G:A / G:ADV'; TAGNT's A-): the rules' A- readings of it are an adjective's. */
function headedAsAdjective(lemma: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>): boolean {
  return (parser.lexicon.get(bareOf(lemma)) ?? []).some((e) => e.lemma === lemma && /(^|\/\s*)[A-Z]:A(?![A-Z])/.test(e.pos)) || parser.ntPos.get(lemma)?.has('A') === true;
}

/**
 * THE rule for an A- reading of a noun (story mw-u2w5klk.699, a fold of .695, .696 and .697): the ending rules and Morpheus offer an adjective's reading (A-NPM, A-NSM) of a lemma in -της or -ων that is a noun: ψάλτης and
 * ἱεροψάλτης (a masculine in -της read as an -ης adjective, with none of the feminine: 1Es.5:41#25 ψάλται), the city Καρχηδών (Morpheus's A-NPM beside Καρχηδόνιος, Eze.27:12#1), μαδών (Eze.29:18#20 μαδῶν is the participle of μαδάω, and
 * the rules read a form that is its own stem as any lemma in -ων). Those readings are junk, hidden (still a candidate for a choice that names one), and the other readings of the lemma are left alone. Which: a lemma in -της that has a
 * noun's reading among the word's own and that TBESG and the New Testament do not have as an adjective (ἀκρατής is one); a lemma in -ων that is a name, with a capital, when neither has it as an adjective (TBESG heads
 * νοήμων, μεγαλόφρων and αὐτόχθων as nouns, though the Septuagint's are adjectives: its N- heading is no proof, and λέων and τρυγών keep the A- readings the rules give them); and a reading the rules make of a form that is its own stem (`rule: μαδων- as μαδων-`) in -ων when the form is also the nominative of a participle of a verb the lexicon has (μαδάω V-PAP-NSM). A compound adjective
 * in -ων no lexicon has (φιλελεήμων) is none of these: its A- readings stay, and `adjectiveReadings` gives it the feminine. Returns the readings to hide; `hide` are those already hidden.
 */
function nounAsAdjective(cands: readonly WordCandidate[], hide: ReadonlySet<WordCandidate>, parser: Pick<Parser, 'lexicon' | 'ntPos'>): WordCandidate[] {
  const out: WordCandidate[] = [];
  const live = cands.filter((c) => !c.hidden && !hide.has(c));
  // a participle in -ων of a verb the lexicon has: the word's own reading of the form as a verb
  const participle = live.some((c) => /^V-[^-]*P-[NV]SM$/.test(c.morph) && knownLemma(c.lemma, parser));
  for (const c of live) {
    if (!c.morph.startsWith('A-') || c.beside === true && (c.via?.[0] === VIA_COMPARATIVE_NOUN || c.via?.[0] === VIA_DEGREE)) continue;
    const lemma = c.lemma.normalize('NFC');
    const bare = bareOf(lemma);
    if (!/(τησ|ων)$/.test(bare) || COMPARATIVE_NOUNS.has(lemma) || headedAsAdjective(lemma, parser)) continue;
    const own = NO_ENDING_RULE.exec(c.via?.[0] ?? '')?.[1];
    if (bare.endsWith('τησ') ? live.some((x) => x.lemma === c.lemma && x.morph.startsWith('N-')) : isCapital(lemma) || (participle && own === bare && !c.source)) out.push(c);
  }
  return out;
}

/**
 * A noun reading whose gender TBESG's rows of the lemma never give (`G:N-M` is the masculine alone): a lemma TBESG heads with no gender (`G:N`, a name's `N:N`), the gender the Septuagint adds (`SEPTUAGINT_FEMININE`,
 * `SEPTUAGINT_MASCULINE`: σχοῖνος feminine, λιμός and πάροδος masculine) and a reading whose gender TBESG gives are none (story mw-u2w5klk.947).
 */
function wrongGender(c: WordCandidate, parser: Pick<Parser, 'lexicon'>): boolean {
  const gender = cngOf(c.morph)?.[2];
  const bare = bareOf(c.lemma);
  if (!gender || (gender === 'F' && SEPTUAGINT_FEMININE.has(bare)) || (gender === 'M' && SEPTUAGINT_MASCULINE.has(bare))) return false;
  const given = (parser.lexicon.get(bareOf(c.lemma)) ?? []).filter((e) => e.lemma === c.lemma && e.pos).flatMap((e) => e.pos.split('/').map((p) => /^\s*G:N-([MFN])\b/.exec(p)?.[1]));
  return given.length > 0 && given.every((g) => g !== undefined) && !given.includes(gender);
}

/**
 * THE judge of a reading nothing gives its lemma (story mw-u2w5klk.847, a fold of .642, .685 and the gerundive of .639). It has two places in the listing, one each side of the cap `junkReadings` puts on the rules' guesses (MAX_NO_ENDING):
 *   - `before-cap` (called by `madeUp`, so a better reading takes the place of one hidden): of a form that is its own stem and ends in -ον, the masculine's or the feminine's nominative or vocative singular, neither of which ends so, and of one
 *     in -τέον, the adverb, a verbal adjective being none (ἡγητέον A-NSM, A-NSF, A-VSM, ADV, Pro.26:23#7: its A-NSN and A-ASN are listed instead); and the accusative of a noun in -σις read off a form accented on the ε of its -έσιν, of a
 *     lemma neither TBESG nor the New Testament has (ἀτελέσις for ἀτελέσιν, Wis.10:7#10): that form is the dative plural of an adjective in -ής, and a noun in -σις is accented before the ε (ἔκθεσιν);
 *   - `after-cap` (`withoutUnfounded`, so nothing is promoted in place of one hidden): a noun's or an adjective's reading the rules make of a form that is its own stem, of a lemma TBESG heads with other parts of speech only (χοῦς is a noun:
 *     no A-NSM, Ecc.12:7#4), and a noun's reading of a gender TBESG's rows of the lemma do not give (χοῦς is N-M: no N-NSF, no neuter; `wrongGender`, story mw-u2w5klk.947). Not where the New Testament has the lemma in that part of speech, not a name, not a lemma in -ων, whose N- heading is no proof (νοήμων: see `nounAsAdjective`), and never an adverb, which TBESG heads in other ways (ἐνταῦθα).
 * Returns the readings to hide; a choice an earlier session wrote may still name one.
 */
export function unfoundedReadings(cands: readonly WordCandidate[], form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>, stage: 'before-cap' | 'after-cap'): WordCandidate[] {
  const bare = bareOf(form);
  const accentedEsin = /ε\u0301σιν$/u.test(form.normalize('NFD'));
  return cands.filter((c) => {
    if (c.hidden || isCapital(c.lemma)) return false;
    if (stage === 'before-cap' && accentedEsin && c.morph === 'N-ASF' && c.beside === true && !c.source && /σισ$/.test(bareOf(c.lemma))) return !knownLemma(c.lemma, parser);
    if (c.source || c.beside || NO_ENDING_RULE.exec(c.via?.[0] ?? '')?.[1] !== bare) return false;
    if (stage === 'before-cap') return /ον$/.test(bare) && (/^[NA]-[NV]S[MF]/.test(c.morph) || (c.morph === 'ADV' && /τεον$/.test(bare)));
    const pos = posOf(c.morph);
    if (!['N', 'A'].includes(pos) || /ων$/.test(bareOf(c.lemma))) return false;
    // TBESG's G:N-M, G:A, 'G:A / G:ADV'; a row of another kind (a name's N:N) or with no part of speech says nothing
    const heads = (parser.lexicon.get(bareOf(c.lemma)) ?? []).filter((e) => e.lemma === c.lemma && e.pos).flatMap((e) => e.pos.split('/').map((p) => /^\s*G:([A-Z]+)/.exec(p)?.[1]));
    // a noun's gender TBESG does not give (χοῦς is N-M: no feminine, no neuter, Ecc.12:7#4; story mw-u2w5klk.947), whether or not the New Testament has the lemma
    if (pos === 'N' && wrongGender(c, parser)) return true;
    if (parser.ntPos.get(c.lemma)?.has(pos)) return false;
    return heads.length > 0 && heads.every((h) => h !== undefined && ['N', 'A', 'V', 'ADV'].includes(h)) && !heads.includes(pos);
  });
}

/** `unfoundedReadings`' second place, on the word as `junkReadings` left it. A word it would leave with nothing to read keeps what it had. */
function withoutUnfounded(word: PendingWord, form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>): PendingWord {
  const hide = new Set(unfoundedReadings(word.candidates, form, parser, 'after-cap'));
  if (hide.size === 0 || word.candidates.every((c) => c.hidden || hide.has(c))) return word;
  const notes = word.notes.includes(NOTE_COMPLETED) ? word.notes : [...word.notes, NOTE_COMPLETED];
  return { ...word, candidates: word.candidates.map((c) => (hide.has(c) ? { ...c, hidden: true as const } : c)), notes };
}

/**
 * THE judge of a reading's lemma (story mw-u2w5klk.449, a fold of .395, .411, .446, .453, .456, .464, .443): a lemma that is no lemma, or the wrong one, is `hidden`: still a candidate (a choice an earlier session wrote that
 * names it still settles its word, applyChoices), not printed in the listing (pending.ts). Which: a prefixed compound Morpheus writes with a hyphen (ἀνά-ὀχλέω, ἐκ-κεντέω: the compound TBESG has, joined, is offered in its place); a verb
 * Morpheus gives under a finite form of its own (ἐπώχατο), or under another verb's lemma where the paradigm gives the form its own (ἐπίσχω for ἐπίσχωμεν, which is ἐπέχω's aorist subjunctive); TAGNT's φαγεῖν for the verb ἐσθίω; a noun or
 * adjective neither TBESG nor the New Testament has that is only another ending of the stem of a lemma TBESG has among the candidates (ἔνεδρον and ἔνεδρος beside ἐνέδρα, ἀνατολάς beside ἀνατολή); and a thin common word under a name the form
 * itself spells (σειρά under Σεειράμ). `capital`: the word's capital is a name's (the capital rule's own test).
 */
export function madeUp(word: PendingWord, form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'>, capital: boolean): PendingWord {
  const cands = word.candidates;
  const hide = new Set<WordCandidate>();
  const adds: WordCandidate[] = [];
  const add = (lemma: string, morph: string, via: string): void => {
    if (!cands.some((x) => x.lemma === lemma && x.morph === morph) && !adds.some((x) => x.lemma === lemma && x.morph === morph)) adds.push(beside(lemma, morph, via));
  };
  const paradigm = cands.filter((c) => c.beside && c.via?.[0] === VIA_PARADIGM);
  const dictionary = verbOf(parser.lexicon, 'εσθιω');
  for (const c of cands) {
    if (c.hidden) continue;
    if (c.lemma.includes('-') && c.lemma.length > 3) {
      hide.add(c);
      const joined = joinedCompound(c.lemma, parser.lexicon);
      if (joined) add(joined, c.morph, VIA_JOINED);
    } else if (c.source === 'morpheus' && c.morph.startsWith('V-') && !/(ω|μι|μαι)$/.test(bareOf(c.lemma)) && !knownLemma(c.lemma, parser)) {
      hide.add(c);
    } else if (c.source === 'morpheus' && c.morph.startsWith('V-') && !knownLemma(c.lemma, parser) && paradigm.some((p) => moodPerson(p.morph) === moodPerson(c.morph))) {
      hide.add(c);
    } else if (c.lemma === 'φαγεῖν'.normalize('NFC') && dictionary && c.morph.startsWith('V-')) {
      hide.add(c);
      add(dictionary, c.morph, VIA_DICTIONARY);
    } else if (UNBREATHED_LEMMAS.get(c.lemma.normalize('NFC'))?.some((l) => cands.some((x) => x.lemma === l))) {
      // the rules' lemma with no breathing, once the accented lemmas are beside it (story mw-u2w5klk.788)
      hide.add(c);
    } else if (!c.source && !c.beside && c.morph.startsWith('V-') && /(τατω|τερω)$/.test(bareOf(c.lemma)) && !parser.ntPos.has(c.lemma) && (parser.lexicon.get(bareOf(c.lemma)) ?? []).every((e) => e.lemma !== c.lemma || !e.pos)) {
      // an adverb TBESG lists in -τατω or -τερω with no part of speech (ἐξωτάτω, outermost; ἐξωτέρω) is no verb, though its letters end as a verb's do (story mw-u2w5klk.716: 1Ki.6:29#12 ἐξωτάτου)
      hide.add(c);
    }
  }
  const sibling = (a: string, b: string): boolean => {
    const x = bareOf(a);
    const y = bareOf(b);
    let p = 0;
    while (p < x.length && p < y.length && x[p] === y[p]) p++;
    // a stem's own consonant that differs is no ending: φύλαξ, the guard, is no other ending of φυλακή, the guarding (ξ and κ; story mw-u2w5klk.699); an ending's σ, ν, ρ is (ἐνύπνιος, ἐνύπνιον)
    const stemLetter = (tail: string): boolean => /^[^αεηιουωσνρ]/.test(tail);
    return p >= 4 && x.length - p <= 3 && y.length - p <= 3 && !(stemLetter(x.slice(p)) && stemLetter(y.slice(p)));
  };
  const noun = (c: WordCandidate): boolean => /^[NA]-/.test(c.morph);
  const real = cands.filter((c) => !hide.has(c) && !c.hidden && noun(c) && knownLemma(c.lemma, parser));
  // a lemma of OWN_LEMMAS is a word of its own, not another ending of a real stem (story mw-u2w5klk.715)
  for (const c of cands) {
    if (hide.has(c) || c.hidden || !noun(c) || c.source === 'form' || c.source === 'name' || knownLemma(c.lemma, parser) || isCapital(c.lemma) || OWN_LEMMAS.has(c.lemma.normalize('NFC'))) continue;
    // the form itself as a lemma (ἀνατολάς: TBESG lists it with no part of speech, under ἀνατολή), or a reading of the same case, number and gender as a lemma TBESG has among the candidates, that lemma only another ending of the same stem
    // (ἔνεδρος A-APN beside ἔνεδρον N-APN): not a second lemma. Another gender or case is another word (νομός beside νομή, χίλιος beside χιλιάς).
    // (a name of the same letters is no such lemma: βλαστός N-NSM beside the name Βλάστος, story mw-u2w5klk.706)
    const own = plain(c.lemma) === plain(form) && real.some((d) => !(bareOf(d.lemma) === bareOf(c.lemma) && isCapital(d.lemma) !== isCapital(c.lemma)) && sibling(c.lemma, d.lemma));
    // a name spelled with the same letters (Βλάστος beside βλαστός, story mw-u2w5klk.485) is a lemma of its own, not another ending of the stem
    const twin = real.some((d) => d.lemma !== c.lemma && !(bareOf(d.lemma) === bareOf(c.lemma) && isCapital(d.lemma) !== isCapital(c.lemma)) && sibling(c.lemma, d.lemma) && cngOf(d.morph) === cngOf(c.morph));
    // (a common word whose name of the same letters has the same parsing among the readings is that name's lower-case reading, not another ending of the stem: κυρία N-ASF beside Κυρία N-ASF and κύριος A-ASF, Pro.24:58#7; story mw-u2w5klk.774)
    const ofName = cands.some((x) => !x.hidden && x.morph === c.morph && isCapital(x.lemma) && !x.source && lowerFirst(x.lemma) === c.lemma.normalize('NFC'));
    if ((own || twin) && !ofName) hide.add(c);
  }
  // THE judge of an A- reading of a noun (story mw-u2w5klk.699, a fold of .695, .696 and .697): see `nounAsAdjective`
  for (const c of nounAsAdjective(cands, hide, parser)) hide.add(c);
  // THE judge of a reading nothing gives its lemma (story mw-u2w5klk.847): see `unfoundedReadings`
  for (const c of unfoundedReadings(cands, form, parser, 'before-cap')) hide.add(c);
  // the readings an adjective's widening made of a reading hidden go with it (story mw-u2w5klk.631: ἔνεδρος A-NSF, made of the A-APN hidden beside ἔνεδρον)
  const widened = (c: WordCandidate): boolean => c.beside === true && (c.via?.[0] === VIA_ADJECTIVE_ENDING || c.via?.[0] === VIA_POSSESSIVE);
  for (const c of cands) {
    if (!widened(c) || c.hidden || hide.has(c)) continue;
    const made = cands.filter((x) => x.lemma === c.lemma && !widened(x));
    if (made.length > 0 && made.every((x) => x.hidden || hide.has(x))) hide.add(c);
  }
  if (capital && cands.some((c) => c.source === 'form' && !c.hidden && plain(c.lemma) === plain(form))) {
    for (const c of cands) if (!c.source && !c.beside && c.lemma === c.lemma.toLowerCase() && c.support <= 2 && plain(c.lemma) !== plain(form)) hide.add(c);
  }
  // a word the hiding would leave with nothing to read keeps what it had: a lemma Morpheus writes with a hyphen is still the only hint a form has (καταλελιμμένοι: κατά-λίπτομαι)
  if (adds.length === 0 && cands.every((c) => c.hidden || hide.has(c))) hide.clear();
  if (hide.size === 0 && adds.length === 0) return word;
  const notes = word.notes.includes(NOTE_COMPLETED) ? word.notes : [...word.notes, NOTE_COMPLETED];
  return { ...word, candidates: [...cands.map((c) => (hide.has(c) ? { ...c, hidden: true as const } : c)), ...adds], notes };
}

/** What the derivation lets the listing ask of the rest of it (derive.ts gives both; a test may give either). */
export interface CompleteContext {
  /** whether a word's capital is a name's: written with a capital that does not open a clause (the capital rule's own test) */
  capital?: (ref: string) => boolean;
  /** whether a word's capital opens a verse or a clause and is not all of that clause (Swete capitalises such a word whatever it is): a word with no candidate is read lower-cased in the Morpheus cache, and as a name by an ending only a Hebrew name has (story mw-u2w5klk.448) or a Greek one (-ς, -ου, -ῳ: story mw-u2w5klk.484) */
  opening?: (ref: string) => boolean;
  /** whether Swete writes a form in lower case somewhere in the file: a capital on it then is a clause's first word, not a name (the capital rule's own test, trained.lowerCase) */
  lowerCase?: (form: string) => boolean;
  /** whether Swete writes a form with a capital that opens no clause somewhere in the file (trained.capital): a lower-case word of that spelling in a name's shape (lowerCaseName) is that name printed in lower case this once (stories mw-u2w5klk.932, .938) */
  capitalForm?: (form: string) => boolean;
  /** the ending rules' candidates for a form, for the spelling the Septuagint prefers */
  parsed?: (form: string) => ReadonlyArray<Candidate>;
  /** the analyses the New Testament's own words give a form (layer 1, the form index): a respelling that is a New Testament form is read by them before the ending rules' (story mw-u2w5klk.515) */
  known?: (form: string) => ReadonlyArray<Analysis>;
}

/** A form in lower case, its grave an acute and in NFC: the spelling a lemma is written in, for comparing a form with a lemma. */
const plain = (s: string): string => s.normalize('NFD').replaceAll('̀', '́').normalize('NFC').toLowerCase();

/** A word in lower case with no breathing: the rules' lemma of a form that is its own stem has none (αριήλ for ἀριήλ), and the form is the same word with it. */
const unbreathed = (s: string): string => plain(s).normalize('NFD').replace(/[\u0313\u0314]/g, '').normalize('NFC');

/** A form accented on its last syllable (an acute, a grave or a circumflex followed by no vowel but an iota subscript: Ἀδαί, Νεισῷ): a name Swete writes with a Greek ending and the Hebrew name's stress; a verb's recessive accent is earlier (Ἐξένεγκε, Ἔκβητε). NFD. */
const LAST_SYLLABLE_ACCENTED = /[\u0300\u0301\u0342]\u0345?[βγδζθκλμνξπρσςτφχψ]*$/u;

/** Whether a reading's lemma is the form's own stem with another ending (Ῥεβέκκα of Ῥεβέκκας, καταφιλέω of Καταφιλήσω): the letters they share are all but at most two of the lemma's, and at least three. `letters` are the form's bare letters. */
const sameStem = (lemma: string, letters: string): boolean => {
  const own = bareOf(lemma);
  let p = 0;
  while (p < own.length && p < letters.length && own[p] === letters[p]) p++;
  return p >= 3 && p >= own.length - 2;
};

const lemmaWithCapital = (lemma: string): string => {
  const [first, ...rest] = [...lemma.normalize('NFC')];
  return (first.toUpperCase() + rest.join('')).normalize('NFC');
};

/**
 * The spellings the Septuagint writes where the New Testament does not (Joshua's no-candidate words): the nasal not assimilated before a stop (ἐνκαταλείψω, συνκαταμιγῆτε, ἐνπυρισμός for ἐγκ-, συγκ-, ἐμπ-), the
 * numerals' τεσσερ- for τεσσαρ-, and the aorist in -οσαν (ἐφάγοσαν, ἴδοσαν, the second aorist's -ον with the third person's -σαν). `third` marks the last: only the third plural of what the form respelled reads.
 */
export function respellings(form: string): Array<{ form: string; third?: true }> {
  const d = form.normalize('NFD');
  const out: Array<{ form: string; third?: true }> = [];
  const add = (spelled: string, third?: true): void => {
    const f = spelled.normalize('NFC');
    if (f !== form.normalize('NFC') && !out.some((o) => o.form === f)) out.push({ form: f, ...(third ? { third } : {}) });
  };
  const assimilated = d.replace(/ν(?=[κγξχ])/gu, 'γ').replace(/ν(?=[πβφψμ])/gu, 'μ');
  if (assimilated !== d) add(assimilated);
  if (/τεσσερ/iu.test(d)) add(d.replace(/(τεσσ)ερ/iu, '$1αρ'));
  if (/οσαν$/u.test(d)) {
    const second = d.replace(/οσαν$/u, 'ον');
    add(second, true);
    // the unaugmented second aorist of ὁράω, ἴδον (ἴδοσαν, Deu.7:19#6), is εἶδον in the New Testament (story mw-u2w5klk.515)
    if (second.normalize('NFC') === 'ἴδον') add('εἶδον', true);
  }
  return out;
}

/** The dictionary's lemma of a second aorist TAGNT heads under another verb: εἶδον is ὁράω's in the lexicon and εἴδω's in TAGNT. */
const SECOND_AORIST_DICTIONARY: ReadonlyMap<string, string> = new Map([['εἴδω', 'ὁράω']].map(([a, b]) => [a.normalize('NFC'), b.normalize('NFC')]));

/**
 * The readings of a word with no candidate that its form gives (story mw-u2w5klk.380): the candidates of a respelling (`respellings`), and, for a name (a capital that does not open a clause), the form as the
 * lemma of a name a Hebrew name's ending makes indeclinable (formNameLemma) or a Greek nominative in -ς (Μαχμάς, Λαχείς) or in -είν (Σαττείν). Each beside, none settles the word.
 */
function fromTheForm(ref: string, form: string, context: CompleteContext, morpheus?: MorpheusCache): WordCandidate[] {
  for (const r of respellings(form)) {
    // a respelling the New Testament has as a word is read by its own analyses (εἶδον is ὁράω, the ending rules' εἴδω is not); the ending rules' otherwise
    const given = context.known?.(r.form) ?? [];
    const found = (given.length ? given.map((a) => ({ ...a, via: [] as string[] })) : [...(context.parsed?.(r.form) ?? [])]).filter((c) => !r.third || (c.morph.startsWith('V-') && /-(1S|3P)$/.test(c.morph)));
    if (found.length === 0) continue;
    const seen = new Set<string>();
    const out: WordCandidate[] = [];
    for (const c of found) {
      const morph = r.third ? c.morph.replace(/-(1S|3P)$/, '-3P') : c.morph;
      if (seen.has(`${c.lemma}|${morph}`)) continue;
      seen.add(`${c.lemma}|${morph}`);
      out.push({ lemma: c.lemma, morph, support: c.support, share: c.share, via: [...c.via, VIA_RESPELLED], beside: true });
      // TAGNT heads the second aorist εἶδον with εἴδω; the dictionary heads it with ὁράω (story mw-u2w5klk.515): both are offered, the dictionary's first
      const dictionary = morph.startsWith('V-2A') ? SECOND_AORIST_DICTIONARY.get(c.lemma) : undefined;
      if (dictionary && !seen.has(`${dictionary}|${morph}`)) {
        seen.add(`${dictionary}|${morph}`);
        out.splice(out.length - 1, 0, { lemma: dictionary, morph, support: c.support, share: c.share, via: [...c.via, VIA_RESPELLED], beside: true });
      }
    }
    return out;
  }
  const via = [VIA_NAME_FORM];
  // a capital that opens a clause says nothing of a name (Swete writes Ἰδού, Μή so), so it is read lower-cased first (story mw-u2w5klk.484): Morpheus's reading of the lower-case form (ᾌσατε as ᾄσατε), then the readings
  // of a name its ending gives: a Hebrew name's (Ἰωναθάν after a high point, Ἰωὰβ at a verse's start: story mw-u2w5klk.448) or a Greek one's that is no verb's (Ἐλιοῦς, Μωσῆς, Ἁγγαίου, Μειχαίας)
  if (!context.capital?.(ref)) {
    if (!context.opening?.(ref)) return lowerCaseName(form, context).map((c) => ({ ...c, support: 0, share: 0, via, beside: true, source: 'form' as const }));
    const lowered = lowerFirst(form);
    const known = lowered === form.normalize('NFC') ? undefined : morpheus?.get(morpheusKey(lowered));
    if (known?.analyses.length) return known.analyses.map((m) => ({ lemma: m.lemma, morph: m.code, support: 0, share: 0, via: [VIA_MORPHEUS_LOWER], source: 'morpheus' as const }));
    const hebrew = hebrewNameReadings(form);
    // a plural is not a clause opener's name, but the accusative plural of a name in -ίτις is (Μωαβείτιδας after a high point, 1Ki.11:1#23; story mw-u2w5klk.713)
    const readings = hebrew.length ? hebrew : formNameReadings(form).filter((c) => OPENING_NAME_ENDING.test(form.normalize('NFC')) && !OPENING_VERB_ENDING.test(form.normalize('NFC')) && (!/^N-[NVAG]P/.test(c.morph) || (c.morph === 'N-APF' && /ιτιδασ$/.test(bareOf(form)))));
    return readings.map((c) => ({ ...c, support: 0, share: 0, via, beside: true, source: 'form' as const }));
  }
  // a name in -ς is a Greek nominative (masculine or feminine), a name in -είν a Hebrew one; the rest formNameLemma gave: every case of every gender (formNameReadings, the one rule of the three places)
  return formNameReadings(form).map((c) => ({ ...c, support: 0, share: 0, via, beside: true, source: 'form' as const }));
}
/**
 * The readings of a word Swete prints in lower case for a name (story mw-u2w5klk.932: 2Ch.34:20#6 χελκείᾳ, the name Χελκείας everywhere else): its letters with a capital are a spelling Swete writes with a capital
 * elsewhere in the file (context.capitalForm, a capital that opens no clause), so the name's readings of one of three shapes: a case of a name in -ίας or -είας (iasNameForm); a case of a gentilic in -αῖος
 * (`gentilicReadings`, story mw-u2w5klk.938: χετταίους, the Hittites); or a Hebrew name's (hebrewNameReadings) that is stressed or ends as no Greek word does (NOT_GREEK_ENDING: βασάν, νάγεβ). A common
 * word of such an ending (αἰγίας, καταξίαν) has no capital spelling in the file and is offered none; one that has, because a quotation opens with it (ἀντιλήμπτωρ, ἀναστήτωσαν), is none of the three.
 */
const lowerCaseName = (form: string, context: CompleteContext): Array<{ lemma: string; morph: string }> => {
  const capital = capitalSpelling(form);
  if (!capital) return [];
  if (!context.capitalForm?.(capital)) return neverCapitalisedName(capital);
  if (iasNameForm(capital)) return formNameReadings(capital);
  const gentilic = gentilicReadings(capital);
  if (gentilic.length > 0) return gentilic;
  return LAST_SYLLABLE_ACCENTED.test(capital.normalize('NFD')) || NOT_GREEK_ENDING.test(bareOf(capital)) ? hebrewNameReadings(capital) : [];
};
/** Hebrew common nouns Swete writes in Greek letters with a name's stress and ending (the ephod, ἐφούδ in the choices: ἐφώδ, ἐφώθ; the offering, μαναά: μανάχ), which are no name's: bare letters. */
const HEBREW_COMMON_NOUNS: ReadonlySet<string> = new Set(['εφωδ', 'εφωθ', 'μαναχ']);
/**
 * A name Swete never writes with a capital (story mw-u2w5klk.959, a fold of .940: Gen.22:22#9 φαλδὰς, Gen.22:24 χαβραθὰ): the word has no candidate and no capital spelling in the file to go by, so only the Hebrew stress says a name:
 * the accent (an acute, or the grave it becomes mid-clause) alone and on the last syllable, and an ending a Hebrew name has or the nominative in -ας (φαλδάς, as a Greek name in -ς is read by
 * `formNameReadings`). Not a circumflex's -ῆς, -οῦς (a Greek name declines), and not a form of another shape: αἰγίας, ἔλαιον have the accent earlier or no name's ending. `capital` is the form with its first letter a capital, in NFC.
 */
const neverCapitalisedName = (capital: string): Array<{ lemma: string; morph: string }> => {
  const d = capital.normalize('NFD');
  // (one accent, on the last syllable: a word with two has an enclitic's accent behind it, ἀντιλήμψονταί, ἀπέκτανκά, a verb's; a circumflex is a Greek name's)
  if (!LAST_SYLLABLE_ACCENTED.test(d) || (d.match(/[\u0300\u0301\u0342]/g) ?? []).length !== 1 || /\u0342/.test(d)) return [];
  const letters = bareOf(capital);
  if (HEBREW_COMMON_NOUNS.has(letters)) return [];
  // a Hebrew name's ending: a consonant no Greek word ends in (ἁβάκ, ἀλαιμώθ), -είν or -είμ (ἐσεφείν, καρασείμ), -θα, -βα, -φα or -χα (χαβραθά, δεβραθά); or a nominative in -ας but -ιας and the aorist participles -στας, -δρας (φαλδάς, θελερσάς; a noun in -ιάς is a common one: θιμωνιάς; συνστάς, διαδράς are participles)
  const shaped = NOT_GREEK_ENDING.test(letters) || /(ειν|ειμ|[θβφχ]α)$/.test(letters) || (/ασ$/.test(letters) && !/ιασ$/.test(letters) && !/(στ|δρ)ασ$/.test(letters));
  return shaped ? formNameReadings(capital) : [];
};
/** A consonant no Greek word ends in (Greek ends in a vowel, ν, ρ, ς, ξ or ψ; κ only in οὐκ and ἐκ): a name's ending that is not Greek's (Νάγεβ). Bare letters. */
const NOT_GREEK_ENDING = /[βγδζθλμπτφχ]$/u;
/** The case and number of a gentilic in -αῖος by its ending's bare letters. */
const GENTILIC_ENDINGS: ReadonlyMap<string, string> = new Map([['οσ', 'NSM'], ['ου', 'GSM'], ['ω', 'DSM'], ['ον', 'ASM'], ['οι', 'NPM'], ['ων', 'GPM'], ['οισ', 'DPM'], ['ουσ', 'APM']]);
/** A case of a gentilic in -αῖος (Χετταίους, Χετταῖον) under its lemma, as the man's noun and the adjective (as Morpheus reads the capital spelling); none for another form. `capital` is in NFC. */
const gentilicReadings = (capital: string): Array<{ lemma: string; morph: string }> => {
  const ending = [...GENTILIC_ENDINGS.keys()].find((e) => bareOf(capital).endsWith(`αι${e}`));
  const stem = ending ? /^(.+α)[ίῖ]$/u.exec(capital.slice(0, -ending.length)) : null;
  return ending && stem ? ['N', 'A'].map((pos) => ({ lemma: `${stem[1]}ῖος`, morph: `${pos}-${GENTILIC_ENDINGS.get(ending) as string}` })) : [];
};
/** A word's first letter in lower case, in NFC (ᾌ is ᾄ): the form a capital that only opens a clause is written in elsewhere. */
const lowerFirst = (form: string): string => {
  const [first, ...rest] = [...form.normalize('NFC')];
  return (first.toLowerCase() + rest.join('')).normalize('NFC');
};
/**
 * The endings a capital that only opens a clause is read as a Greek name by (story mw-u2w5klk.484): -ς and the genitive -ου or dative -ῳ; the verbs' -ον, -α, -ν (Κέκραξον, Ἐνκαταλέλοιπα) are not a name's here.
 * Nor is a second person singular's -εις, -ῃς or -ῇς with no accent on it (Κατεπεποίθεις, Eze.16:15#1: story mw-u2w5klk.507); a name's -είς (Ἰαβείς) carries its acute and a Greek name's -ῆς, -οῦς its circumflex.
 */
const OPENING_NAME_ENDING = /(ς|ου|ῳ)$/u;
const OPENING_VERB_ENDING = /(εις|ῃς|ῇς)$/u;
const VIA_MORPHEUS_LOWER = 'Morpheus: the second method, a build tool, on the form in lower case (the capital only opens a clause)';
const VIA_NAME_WIDER = 'a name that does not decline: the gender and number of its article, or the plural of a place named in the neuter plural';
const VIA_NAME_FORM = 'a name no lexicon has: the form itself as the lemma, a Greek nominative or a Hebrew name\'s ending';
export const VIA_NUMERAL_COMPOUND = 'an indeclinable numeral in -καίδεκα (ἑκκαίδεκα, τρισκαίδεκα): TAGNT has none of them, so the rules\' A-NUI (the form is its own lemma) is no reading of a word the New Testament does not show';
export const VIA_IONIC_SHIP = 'the Ionic forms of ναῦς (νηί, νηῶν, νῆες): the Septuagint has them, TBESG lists the Attic lemma only';
export const VIA_MASCULINE_YS = 'a noun in -υς the rules read only as a neuter: the nominative in the masculine and the feminine (πέλεκυς, the battle-axe)';
export const VIA_NAME_FOR_JUNK = 'a name written with a capital mid-clause that the New Testament does not show: its own lemma, where the rules read only a verb or a noun of other letters (Νεισῷ, Ἀδαί)';
export const VIA_ADVERB_OF_ADJECTIVE = 'the adverb in -ως of an adjective TBESG has, itself no row of TBESG (ἰδίως of ἴδιος)';
/** The Ionic forms of ναῦς (bare letters), each with the cases of the feminine it is: TBESG has the lemma, the New Testament only its Attic forms (ναῦν, 27:41), and Swete's Kings write νηῶν, νηί, νῆες. */
const IONIC_SHIP: ReadonlyMap<string, readonly string[]> = new Map([
  ['νηοσ', ['GSF']], ['νηι', ['DSF']], ['νηα', ['ASF']], ['νηεσ', ['NPF', 'VPF']], ['νηων', ['GPF']], ['νηυσι', ['DPF']], ['νηυσιν', ['DPF']], ['νηασ', ['APF']],
  ['ναυσι', ['DPF']], ['ναυσιν', ['DPF']],
]);

export const VIA_ACCUSATIVE_PLURAL_AS = 'a masculine in -ας whose lemma is its form: the -ας of its nominative singular is also its accusative plural (μανδραγόρας, μανδύας)';

/**
 * THE function for the slots of a common noun the listing left out (story mw-u2w5klk.845, a fold of .741, .811, .821, .837 and .841). Beside it, three small tables and rules of the same story: λιμός in `SEPTUAGINT_MASCULINE` (.837), παῖς in
 * `SEPTUAGINT_FEMININE` (.821: Morpheus had the feminine of Est.2:7#4 on main; the table gives it to a form Morpheus does not read) and the iota subscript of `junkReadings` (.841: a form with one is a dative, whose reading was cut with the
 * rules' other cases). The readings to add beside the candidates, for a form in lower case, none a candidate has already:
 *   - a noun in -υς the rules read from the whole form as a neuter and nothing else (story mw-u2w5klk.715: 1Ki.6:12#15 πέλεκυς, which TBESG's added row (G8685) heads N-N): no neuter has -υς in the nominative, a third declension's is
 *     masculine or feminine; the rules' lemma has no breathing, so a form that has one (ὀφρύς) is compared without it (story mw-u2w5klk.811);
 *   - a masculine in -ας the rules read in the singular alone, whose lemma is the form (Gen.30:15#15 μανδραγόρας, 2Sa.10:4#15 μανδύας): its -ας is the accusative plural too (story mw-u2w5klk.741); not a name's, whose plural no text has.
 */
function commonNounSlots(out: readonly WordCandidate[], form: string): WordCandidate[] {
  const letters = bareOf(form);
  const added: WordCandidate[] = [];
  const owned = (lemma: string, morph: string): boolean => out.some((c) => c.morph === morph && c.lemma === lemma) || added.some((c) => c.morph === morph && c.lemma === lemma);
  if (isCapital(form)) return added;
  if (/υσ$/.test(letters) && letters.length > 4) {
    const own = out.filter((c) => /^N-NSN$/.test(c.morph) && unbreathed(c.lemma) === unbreathed(form) && !c.source && !c.beside && NO_ENDING_RULE.test(c.via?.[0] ?? ''));
    if (own.length > 0 && !out.some((c) => c.morph.startsWith('A-') && bareOf(c.lemma) === letters)) {
      for (const g of 'MF') if (!owned(own[0].lemma, `N-NS${g}`)) added.push(beside(own[0].lemma, `N-NS${g}`, VIA_MASCULINE_YS));
    }
  }
  if (/ασ$/.test(letters)) {
    for (const c of out) {
      if (c.morph !== 'N-NSM' || c.hidden || isCapital(c.lemma) || !/ασ$/.test(bareOf(c.lemma)) || unbreathed(c.lemma) !== unbreathed(form)) continue;
      if (!owned(c.lemma, 'N-APM')) added.push(beside(c.lemma, 'N-APM', VIA_ACCUSATIVE_PLURAL_AS));
    }
  }
  return added;
}

export const VIA_PRONOUN_GENDER = 'the interrogative or indefinite pronoun: the same form in each gender and case its ending has (TAGNT tags only the ones it shows: τίνος as the masculine and the neuter)';
export const VIA_COMPARATIVE_POSITIVE = 'a comparative in form that the Septuagint parses as the positive (πρεσβυτέρα, the elder sister): the adjective with no degree, in each gender and case its ending has';
export const VIA_LACKED_ADJECTIVE = 'an adjective TBESG lacks: the adjective in each case, number and gender its ending has (ἥμερος, of two endings; πάρινος)';

/** The cases, numbers and genders of each form of τίς and τις, by its bare letters (final sigma σ). */
const TIS_FORMS: ReadonlyMap<string, readonly string[]> = new Map([
  ['τισ', ['NSM', 'NSF']], ['τι', ['NSN', 'ASN']], ['τινοσ', ['GSM', 'GSF', 'GSN']], ['τινι', ['DSM', 'DSF', 'DSN']], ['τινα', ['ASM', 'ASF', 'NPN', 'APN']],
  ['τινεσ', ['NPM', 'NPF']], ['τινων', ['GPM', 'GPF', 'GPN']], ['τισι', ['DPM', 'DPF', 'DPN']], ['τισιν', ['DPM', 'DPF', 'DPN']], ['τινασ', ['APM', 'APF']],
]);
/**
 * The adjectives no lexicon has that a choice needs (Morpheus has ἥμερος in the neuter alone): the lemma, whether its feminine is the masculine's form ('two') or its own ('three'), and the forms of its letters that are another
 * word's (ἡμέρα, the day, has ἥμερος's stem). A row each: a rule for any form in -ος would read every noun in -ος as an adjective. NFC.
 */
const LACKED_ADJECTIVES: ReadonlyArray<readonly [lemma: string, kind: 'two' | 'three', not: readonly string[]]> = ([
  ['ἥμερος', 'two', ['ἡμέρα', 'ἡμέρᾳ', 'ἡμέραν', 'ἡμέρας', 'ἡμέραι', 'ἡμέραις', 'ἡμερῶν']],
  ['πάρινος', 'three', []],
] as const).map(([lemma, kind, not]) => [lemma.normalize('NFC'), kind, not.map((f) => f.normalize('NFC'))] as const);

/**
 * THE function for the slots of an adjective, a pronoun or a participle the listing left out (story mw-u2w5klk.846, a fold of .486, .771, .822 and .834: a Builder had no right candidate and guessed). The readings a form has, with
 * those it is owed beside them, for a form in lower case:
 *   - τίς and τις in every gender the form's ending has (Job.38:29#4 τίνος I-GSF, which TAGNT tags only masculine and neuter; `TIS_FORMS`);
 *   - a comparative TAGNT heads as a noun (COMPARATIVE_NOUNS) as the positive too, with no -C (Eze.16:46#5 πρεσβυτέρα A-NSF);
 *   - an adjective TBESG lacks, a row of `LACKED_ADJECTIVES` (Est.3:13#86 ἥμερον A-ASF, of two endings; Est.1:6#18 παρίνοις A-DPM), and the rules' lemma that is the form itself hidden beside it (Παρίνοις);
 *   - the adverb in -ως of an adjective the candidates read and TBESG heads with no part of speech (Est.3:13#119 ἀπαραλλάκτως, which the rules read as ἀπαράλλακτος A-APN alone); not a participle's -ώς;
 *   - the nominative singular of a participle read only as an address: the vocative has the nominative's form, but for one in -ε (Jer.22:13#2 οἰκοδομῶν, a nominative absolute). completeReadings does the plural and the neuter.
 */
function foldedReadings(candidates: readonly WordCandidate[], form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'> | undefined): WordCandidate[] {
  let out = [...candidates];
  if (isCapital(form)) return out;
  const owned = (lemma: string, morph: string): boolean => out.some((c) => c.morph === morph && c.lemma === lemma);
  const letters = bareOf(form);
  const add = (lemma: string, morph: string, via: string): void => {
    if (!owned(lemma, morph)) out.push(beside(lemma, morph, via));
  };
  for (const c of [...out]) {
    const kind = /^([IX])-[NGDAV][SP][MFN]$/.exec(c.morph)?.[1];
    if (!kind || c.hidden || bareOf(c.lemma) !== 'τισ') continue;
    for (const cng of TIS_FORMS.get(letters) ?? []) add(c.lemma, `${kind}-${cng}`, VIA_PRONOUN_GENDER);
  }
  if (parser) {
    for (const lemma of new Set(out.filter((c) => !c.hidden && /^[NA]-/.test(c.morph) && COMPARATIVE_NOUNS.has(c.lemma.normalize('NFC'))).map((c) => c.lemma))) {
      for (const reading of adjectiveReadings(beside(lemma, 'A-ASN-C', VIA_COMPARATIVE_POSITIVE), form)) {
        add(lemma, reading.replace(/-C$/, ''), VIA_COMPARATIVE_POSITIVE);
        // and the noun after an article (Gen.19:31#4 ἡ πρεσβυτέρα, the elder [daughter]; story mw-u2w5klk.947): the rules read the noun in the cases they know (N-DSF) and the adjective's feminine nominative had no noun beside it
        add(lemma, reading.replace(/-C$/, '').replace(/^A-/, 'N-'), VIA_COMPARATIVE_POSITIVE);
      }
    }
    const written = form.normalize('NFD').replaceAll('̀', '́').normalize('NFC');
    for (const [lemma, kind, not] of LACKED_ADJECTIVES) {
      if (not.includes(written) || (parser.lexicon.get(bareOf(lemma)) ?? []).some((e) => e.lemma === lemma && e.pos)) continue;
      let readings = adjectiveReadings(beside(lemma, 'A-NSM', VIA_LACKED_ADJECTIVE), form);
      if (kind === 'two') {
        // no feminine ending of its own (-αι, -αις): the masculine's and the neuter's, and the masculine's again as the feminine
        const own = readings.filter((r) => !/^A-..F$/.test(r));
        readings = [...own, ...own.filter((r) => /^A-..M$/.test(r)).map((r) => withCng(r, `${r.slice(2, 4)}F`))];
      }
      for (const reading of readings) add(lemma, reading, VIA_LACKED_ADJECTIVE);
      if (readings.length === 0) continue;
      const made = (c: WordCandidate): boolean => !c.hidden && !c.source && isCapital(c.lemma) && bareOf(c.lemma) === letters;
      out = out.map((c) => (made(c) ? { ...c, hidden: true } : c));
    }
    if (/ωσ$/.test(letters) && letters.length >= 5 && !/εωσ$/.test(letters) && !/ω[̓̔]*[̀́]ς$/u.test(form.normalize('NFD')) && !out.some((c) => bareOf(c.lemma) === letters && c.morph === 'ADV') && (parser.lexicon.get(letters) ?? []).every((e) => !e.pos)) {
      const stem = letters.slice(0, -2);
      const headed = (c: WordCandidate): boolean => (parser.lexicon.get(bareOf(c.lemma)) ?? []).some((e) => e.lemma === c.lemma && !e.pos);
      if (out.some((c) => !c.hidden && /^A-/.test(c.morph) && [`${stem}οσ`, `${stem}ησ`].includes(bareOf(c.lemma)) && headed(c))) out.push(beside(plain(form), 'ADV', VIA_ADVERB_OF_ADJECTIVE));
    }
  }
  for (const c of [...out]) {
    if (c.hidden || !/^V-\d?[A-Z]{2}P-VS[MF]$/.test(c.morph) || /ε$/.test(letters)) continue;
    const nominative = withCng(c.morph, `N${cngOf(c.morph)?.slice(1)}`);
    // as completeReadings' nominative beside an address: a parsing another lemma's candidate already has is not offered again
    if (!out.some((x) => x.morph === nominative)) out.push(beside(c.lemma, nominative, VIA_NOMINATIVE));
  }
  return out;
}

/**
 * The readings a form's shape gives beside the candidates it has (story mw-u2w5klk.380; the cases are in the header, 7): the neuter plural nominative beside the accusative (ἰσχυρά, κατακεκαλυμμένα, ἔργα), the cases of
 * an indeclinable noun (μάννα is N-ASN and N-GSN in the New Testament: also the nominative, dative and vocative), the neuter in -ον TBESG heads with -ος (κεφάλαιον, ἱλαστήριον), the feminine of a two-ending
 * adjective (ἀκάθαρτος), the capital of a name TBESG gives no part of speech and no verb its letters spell (Θαρσεὶς, not θαρσεῖς), and a name's nominative (Μαχμάς beside Morpheus's accusative plural).
 * Those that add are beside, so no choice that named a candidate before is refused; only the θαρσείς in lower case gives way to the name that is the word's.
 */
function shapeReadings(candidates: readonly WordCandidate[], form: string, ref: string, parser: Pick<Parser, 'lexicon' | 'ntPos'> | undefined, context: CompleteContext): WordCandidate[] {
  let out = [...candidates];
  const owned = (lemma: string, morph: string): boolean => out.some((c) => c.morph === morph && c.lemma === lemma);
  const entriesOf = (lemma: string): LexEntry[] => (parser?.lexicon.get(bareOf(lemma)) ?? []).filter((e) => e.lemma === lemma);
  const letters = bareOf(form);
  // a name written with a capital mid-clause: TBESG's lemma without a part of speech is the name itself; the verb its letters also spell (θαρσεῖς) is not read
  if (parser && context.capital?.(ref)) {
    const named = out.filter((c) => c.morph.startsWith('N-') && !isCapital(c.lemma) && plain(c.lemma) === plain(form) && !parser.ntPos.has(c.lemma) && entriesOf(c.lemma).length > 0 && entriesOf(c.lemma).every((e) => !e.pos));
    if (named.length) out = named.map((c) => ({ ...c, lemma: lemmaWithCapital(c.lemma), via: [...(c.via ?? []), VIA_NAME] }));
    for (const c of [...out]) {
      const cng = cngOf(c.morph);
      if (!cng || !c.morph.startsWith('N-') || !isCapital(c.lemma) || plain(c.lemma) !== plain(form)) continue;
      const nominative = withCng(c.morph, `NS${cng[2]}`);
      if (!owned(c.lemma, nominative)) out.push(beside(c.lemma, nominative, VIA_NAME));
    }
  }
  // an indeclinable noun: the form is its lemma, and a case no declined noun has (genitive, dative) says it does not decline: every case of its genders
  // (the lemma of a form the no-ending rules read is written with no breathing, and Swete's αἰλάμ has one: the breathing is no part of being the same word, for a word in lower case; a name's breathing tells Ἰ from Ἱ, and the rules' lemma of a name (αριήλ) is no indeclinable noun; story mw-u2w5klk.744)
  const same = out.filter((c) => /^N-[NGDAV]S[MFN]$/.test(c.morph) && (isCapital(c.lemma) || isCapital(form) || UNBREATHED_LEMMAS.has(c.lemma.normalize('NFC')) ? plain(c.lemma) === plain(form) : unbreathed(c.lemma) === unbreathed(form)));
  // (not a masculine in -ας in the genitive: Ἀχειμάας N-GSM is the Hebrew name Swete writes so in the genitive, parser.ts declinedNameReadings; its other cases are not the form; story mw-u2w5klk.698)
  const doesNotDecline = same.filter((c) => /^N-[GD]/.test(c.morph) && !(c.morph === 'N-GSM' && /ασ$/.test(bareOf(c.lemma))));
  for (const c of doesNotDecline) {
    for (const k of 'NGDAV') if (!owned(c.lemma, `N-${k}S${c.morph.slice(-1)}`)) out.push(beside(c.lemma, `N-${k}S${c.morph.slice(-1)}`, VIA_INDECLINABLE));
  }
  // and its plural, in each gender it has a plural reading of (story mw-u2w5klk.705: ταῖς δέκα μεχωνώθ, N-DPF, had the plural's nominative, genitive and accusative from the New Testament and no dative)
  // (not for a form the no-ending rules read from a stem that is the whole form, which the listing then trims to a few readings: στρέμμα with its genitive guessed is no indeclinable noun, completeReadings' MAX_NO_ENDING)
  const guessed = (c: WordCandidate): boolean => !c.source && !c.beside && NO_ENDING_RULE.test(c.via?.[0] ?? '') && /[αεηιουωνρσξψ]$/.test(letters) && !isCapital(c.lemma) && !entriesOf(c.lemma).some((e) => e.pos.startsWith('N:'));
  for (const lemma of new Set(doesNotDecline.filter((c) => !guessed(c)).map((c) => c.lemma))) {
    for (const g of new Set(out.filter((c) => c.lemma === lemma && /^N-[NGDAV]P[MFN]$/.test(c.morph)).map((c) => c.morph.slice(-1)))) {
      for (const k of 'NGDAV') if (!owned(lemma, `N-${k}P${g}`)) out.push(beside(lemma, `N-${k}P${g}`, VIA_INDECLINABLE_PLURAL));
    }
  }
  // a Hebrew plural in -ίμ that Swete spells -είν or -ίν (χερουβίμ: 1Ki.8:6#25 τῶν χερουβείν, N-GPN; 1Ki.6:25#5 τοῦ χερουβείν, N-GSN, a cherub alone): the New Testament has it in the nominative and accusative of one gender, and the word is the same in
  // every case of both numbers
  {
    const spelled = (s: string): string => bareOf(s).replaceAll('ει', 'ι');
    const heard = spelled(form);
    for (const c of [...out]) {
      if (!/^N-[NAV]P[MFN]$/.test(c.morph) || !/ιμ$/.test(bareOf(c.lemma)) || isCapital(c.lemma)) continue;
      const own = spelled(c.lemma);
      if (heard !== own && heard !== `${own.slice(0, -1)}ν`) continue;
      for (const number of 'SP') for (const k of 'NGDAV') if (!owned(c.lemma, `N-${k}${number}${c.morph.slice(-1)}`)) out.push(beside(c.lemma, `N-${k}${number}${c.morph.slice(-1)}`, VIA_INDECLINABLE_PLURAL));
    }
  }
  // the neuter TBESG heads with -ος (κεφάλαιος G:N-N, `-αιον, τό`; ἐφόδιος, ἐξόδιος): the form in -ον is also the lemma in -ον, beside the lemma in -ος (a choice that names it, as the rows of Deuteronomy do, still finds it)
  if (parser) {
    for (const c of [...out]) {
      if (!/^N-[NAV]SN$/.test(c.morph) || !/ιος$/.test(c.lemma) || !entriesOf(c.lemma).some((e) => /N-N/.test(e.pos)) || letters !== `${bareOf(c.lemma).slice(0, -2)}ον`) continue;
      const lemma = `${c.lemma.slice(0, -2)}ον`.normalize('NFC');
      if (!owned(lemma, c.morph)) out.push({ ...c, lemma, via: [VIA_NEUTER_ON], beside: true });
    }
  }
  // a comparative the rules read only as a noun (story mw-u2w5klk.661: Eze.16:46#5 πρεσβυτέρα, the elder sister; TAGNT has πρεσβύτερος as a noun and as the comparative's -C): the adjective's readings of the form, each gender and case its ending is
  if (parser) {
    for (const lemma of new Set(out.filter((c) => /^N-/.test(c.morph) && COMPARATIVE_NOUNS.has(c.lemma.normalize('NFC'))).map((c) => c.lemma))) {
      if (out.some((c) => c.lemma === lemma && c.morph.startsWith('A-')) || entriesOf(lemma).length === 0) continue;
      for (const reading of adjectiveReadings(beside(lemma, 'A-ASN-C', VIA_COMPARATIVE_NOUN), form)) if (!owned(lemma, reading)) out.push(beside(lemma, reading, VIA_COMPARATIVE_NOUN));
    }
    // an adjective TBESG heads only as a noun (πίων G:N, πυρίκαυστος and αἰχμάλωτος G:N-M, λοιμός G:N-M, story mw-u2w5klk.735): the adjective's readings of the form, each case, number and gender its ending has, with no candidate needed
    for (const [lemma, kind] of NOUN_ADJECTIVES) {
      if (entriesOf(lemma).length === 0) continue;
      const seed = beside(lemma, 'A-NSM', VIA_NOUN_ADJECTIVE);
      const readings = adjectiveReadings(seed, form);
      // a form that is the whole lemma in -ων is the nominative of the masculine and the feminine (adjectiveReadings gives it to a comparative only)
      if (readings.length === 0 && letters === bareOf(lemma) && letters.endsWith('ων')) readings.push('A-NSM', 'A-NSF');
      // an adjective of two endings has no feminine of its own: the masculine's form is the feminine's
      if (kind === 'two') for (const reading of [...readings]) if (/^A-[NGDAV][SP]M$/.test(reading)) readings.push(withCng(reading, `${reading.slice(2, 4)}F`));
      // a reading only Morpheus's cache has (Isa.1:7#8 πυρίκαυστος A-NPF) is the parser's too, so a host with no cache holds the row's reading: it takes the cache's place
      for (const reading of readings) {
        const cached = out.findIndex((c) => c.lemma === lemma && c.morph === reading && c.source === 'morpheus');
        if (cached >= 0) out[cached] = beside(lemma, reading, VIA_NOUN_ADJECTIVE);
        else if (!owned(lemma, reading)) out.push(beside(lemma, reading, VIA_NOUN_ADJECTIVE));
      }
    }
    // an adjective Morpheus declines in a table that holds nouns too (μέλας, τάλας: story mw-u2w5klk.900, Zec.6:2#15 μέλανες N-NPM): its N- reading is the adjective's, offered as the A- reading and the noun's hidden (still a candidate for a choice that names it)
    for (const c of [...out]) {
      if (c.source !== 'morpheus' || c.hidden || !/^N-[NGDAV][SP][MFN]$/.test(c.morph) || !MORPHEUS_ADJECTIVES.has(c.lemma.normalize('NFC'))) continue;
      const reading = `A-${c.morph.slice(2)}`;
      if (!owned(c.lemma, reading)) out.push(beside(c.lemma, reading, VIA_MORPHEUS_ADJECTIVE, 'morpheus'));
      out[out.indexOf(c)] = { ...c, hidden: true };
    }
    // a masculine in -ίας TBESG heads as a neuter (ἐγκρυφίας, Eze.4:12#2 ἐνκρυφίαν): the masculine's readings of the form, beside the neuter's the lexicon gave (a neuter in -ας, κέρας, has a stem in -ατ- and is no -ίας)
    for (const lemma of new Set(out.filter((c) => /^N-[NGDAV]SN$/.test(c.morph) && /ιασ$/.test(bareOf(c.lemma)) && !isCapital(c.lemma)).map((c) => c.lemma))) {
      if (out.some((c) => c.lemma === lemma && /^N-..[SP]M$/.test(c.morph)) || !entriesOf(lemma).some((e) => /N-N/.test(e.pos))) continue;
      const stem = nasalsOf(bareOf(lemma).slice(0, -2));
      const spelled = nasalsOf(letters);
      if (!spelled.startsWith(stem)) continue;
      for (const code of codesOf(MASCULINE_IAS_ENDINGS, spelled.slice(stem.length), form.normalize('NFD').includes('\u0345'))) if (!owned(lemma, `N-${code}`)) out.push(beside(lemma, `N-${code}`, VIA_MASCULINE_IAS));
    }
  }
  // an indeclinable noun TBESG heads with a part of speech N:N, and Swete spells with a diphthong (εἵν, the measure hin: TBESG's ἵν; Exo.29:40#11, Eze.4:11#9, 18 words): the lemma in every case of every gender, beside the rules' readings
  if (parser && !isCapital(form) && /^ει/.test(letters)) {
    const key = letters.slice(1);
    for (const e of parser.lexicon.get(key) ?? []) {
      if (e.pos !== 'N:N' || bareOf(e.lemma) !== key || isCapital(e.lemma) || out.some((c) => bareOf(c.lemma) === key)) continue;
      for (const n of formNameCandidates(e.lemma.normalize('NFC'))) if (!owned(n.lemma, n.morph)) out.push(beside(n.lemma, n.morph, VIA_INDECLINABLE_WORD));
    }
  }
  // the masculine of a neuter in -ον, -ου, -ῳ, -ων, -οις and the nominative of a comparative's -ους, and the other way (story mw-u2w5klk.485): before the loop below, so a two-ending adjective's feminine follows them
  for (const c of [...out]) {
    for (const reading of adjectiveReadings(c, form)) if (!owned(c.lemma, reading)) out.push(beside(c.lemma, reading, VIA_ADJECTIVE_ENDING));
  }
  for (const c of [...out]) {
    const cng = cngOf(c.morph);
    if (!cng) continue;
    // the neuter plural nominative is the accusative's form
    if (cng === 'APN' && /^([NA]-|V-[^-]*P-)/.test(c.morph)) {
      const nominative = withCng(c.morph, 'NPN');
      if (!owned(c.lemma, nominative)) out.push(beside(c.lemma, nominative, VIA_NEUTER_PLURAL));
    }
    // the first-declension feminine of an adjective in -ος ends as its neuter plural does (ἀριστερά, δεξιά, πονηρά): the singular nominative or vocative beside the plural nominative, accusative and vocative (story mw-u2w5klk.448)
    if (/^A-[NV]SF$/.test(c.morph) && /οσ$/.test(bareOf(c.lemma)) && /[αά]$/.test(plain(form))) {
      for (const plural of ['NPN', 'APN']) {
        const morph = withCng(c.morph, plural);
        if (!owned(c.lemma, morph)) out.push(beside(c.lemma, morph, VIA_FEMININE_PLURAL));
      }
    }
    // an adjective with two endings has no feminine of its own: the masculine's form is the feminine's
    if (parser && c.morph.startsWith('A-') && cng[2] === 'M' && entriesOf(c.lemma).some((e) => e.twoEnding)) {
      const feminine = withCng(c.morph, `${cng.slice(0, 2)}F`);
      if (!owned(c.lemma, feminine)) out.push(beside(c.lemma, feminine, VIA_TWO_ENDING));
    }
  }
  // an adjective in -ύς (πραΰς, ὀξύς, βαρύς) in a case of its three endings (-ύς, -εῖα, -ύ): the stem and the ending of the form, the lemma TBESG's (story mw-u2w5klk.448: πραείᾳ was offered A-NSF alone)
  if (parser) {
    for (const [ending, cases] of UPSILON_ENDINGS) {
      if (letters.length <= ending.length || !letters.endsWith(ending)) continue;
      const lemma = parser.lexicon.get(`${letters.slice(0, -ending.length)}υσ`)?.find((e) => e.pos.includes('A') && /[υύΰ]ς$/.test(e.lemma))?.lemma;
      // the stem is never accented in these forms, but for an adjective whose own stem is (ἥμισυς: ἡμίσεις, story mw-u2w5klk.661)
      if (!lemma || (stemAccented(form, letters.length - ending.length) && !stemAccented(lemma, letters.length - ending.length))) continue;
      // the Septuagint writes ἥμισυς's masculine plural for the feminine too (τὰς ἡμίσεις, Eze.16:51#5; story mw-u2w5klk.661)
      const feminine = bareOf(lemma) === 'ημισυσ' && ending === 'εισ' ? ['NPF', 'VPF', 'APF'] : [];
      for (const cng of [...cases, ...feminine]) if (!owned(lemma, `A-${cng}`)) out.push(beside(lemma, `A-${cng}`, VIA_UPSILON_ADJECTIVE));
    }
  }
  // an indeclinable numeral in -καίδεκα (story mw-u2w5klk.709: 1Ki.12:24#69 ἑκκαίδεκα had an adverb and the adjective's cases and never the numeral's A-NUI): the rules' A-NUI of a lemma the New Testament does not show is dropped by `tidy`
  // (`plausible`), and TAGNT has none of these numbers (the New Testament writes δεκαπέντε, δεκαέξ), so the form in lower case is its own lemma, indeclinable
  if (/.καιδεκα$/.test(letters)) {
    const lemma = plain(form);
    if (!owned(lemma, 'A-NUI')) out.push(beside(lemma, 'A-NUI', VIA_NUMERAL_COMPOUND));
  }
  // the Ionic forms of ναῦς (story mw-u2w5klk.711: νηί had no candidate, νηῶν only νηέω, to put, to heap up): the lemma TBESG has, in the case of the form
  if (parser && IONIC_SHIP.has(letters)) {
    const ship = entriesOf('ναῦς'.normalize('NFC')).find((e) => /(^|[^A-Z])N($|[^A-Z])/.test(e.pos));
    if (ship) for (const code of IONIC_SHIP.get(letters) ?? []) if (!owned(ship.lemma, `N-${code}`)) out.push(beside(ship.lemma, `N-${code}`, VIA_IONIC_SHIP));
  }
  // the slots a common noun was owed: the masculine and feminine nominative of a noun in -υς the rules read as a neuter, the accusative plural of a masculine in -ας (`commonNounSlots`)
  for (const slot of commonNounSlots(out, form)) out.push(slot);
  // the slots an adjective, a pronoun or a participle was owed (`foldedReadings`)
  out = foldedReadings(out, form, parser);
  // the adverb in -ως of an adjective TBESG has (story mw-u2w5klk.716: 1Ki.5:6#36 ἰδίως, TBESG has ἴδιος and no adverb of it): the form is its own lemma, an adverb, where the lexicon has neither a row of those letters nor any ADV reading of them is listed
  if (parser && !isCapital(form) && /ωσ$/.test(letters) && letters.length >= 5 && !/εωσ$/.test(letters) && !out.some((c) => bareOf(c.lemma) === letters && c.morph === 'ADV') && (parser.lexicon.get(letters) ?? []).every((e) => !e.pos)) {
    const stem = letters.slice(0, -2);
    const adjective = [...(parser.lexicon.get(`${stem}οσ`) ?? []), ...(parser.lexicon.get(`${stem}ησ`) ?? [])].some((e) => /(^|[^A-Z])A($|[^A-Z])/.test(e.pos) && !e.contracted);
    if (adjective) out.push(beside(plain(form), 'ADV', VIA_ADVERB_OF_ADJECTIVE));
  }
  // the short forms of ἐγώ and σύ (story mw-u2w5klk.430): TAGNT has rows for μου, μοι, σου, σοι as it writes them, and a Septuagint accent (μοῦ, σοί, σέ) finds only
  // what TAGNT's lemmas of that spelling are (1Sa.22:23#12 μοῦ: P-1NS, P-2NS, P-NSM and μής), so the pronoun's own reading is added beside them
  const short = SHORT_PRONOUNS.get(letters);
  if (short) {
    const [lemma, morph] = short;
    // already listed as it is (ἐγώ P-1GS), or as TAGNT's possessive code of it, which `personal` lists as that
    const listed = out.some((c) => c.lemma.normalize('NFC') === lemma && (c.morph === morph || pronounCode(c.lemma, c.morph) === morph));
    // the pronoun leads its own listing (story mw-u2w5klk.865: Hos.13:14#24 μοῦ was P-1NS, P-2NS, P-NSM, μής N-GSM and the pronoun last): the lemma the rules made of the form itself (μοῦ, by `rule:`) and Morpheus's reading of another
    // lemma (μής) are no reading of a short pronoun's letters. They are hidden, not dropped: a choice an earlier session wrote may name one (the listing prints no hidden candidate, pending.ts)
    out = out.map((c) => {
      const own = c.lemma.normalize('NFC') === lemma;
      const made = !c.source && !c.beside && (c.via?.[0] ?? '').startsWith('rule:') && bareOf(c.lemma) === letters && !isCapital(c.lemma);
      return !c.hidden && !own && (made || c.source === 'morpheus') ? { ...c, hidden: true } : c;
    });
    if (!listed) out.unshift(beside(lemma, morph, VIA_SHORT_PRONOUN));
  }
  // τίνα and τινά of the interrogative and the indefinite pronoun are the neuter plural, nominative and accusative, as well as the masculine and feminine accusative singular (story mw-u2w5klk.499:
  // Job.23:5#9 τίνα was I-ASM, I-ASF, I-NPN); TAGNT shows the neuter plural of the one kind in the other's case. Each in the pronoun's own kind (I- or X-) of the readings the word has
  if (letters === 'τινα') {
    for (const c of [...out]) {
      if (bareOf(c.lemma) !== 'τισ' || !/^[IX]-/.test(c.morph)) continue;
      for (const plural of ['NPN', 'APN']) {
        const morph = withCng(c.morph, plural);
        if (!owned(c.lemma, morph)) out.push(beside(c.lemma, morph, VIA_NEUTER_PLURAL_PRONOUN));
      }
    }
  }
  // the adverb TBESG heads under the neuter an adjective is read as (ὕστερον: TAGNT has ὕστερος A-ASN-C, TBESG the adverb ὕστερον of its own, story mw-u2w5klk.631)
  if (parser) {
    for (const c of [...out]) {
      if (!/^A-/.test(c.morph) || !/(οσ|ησ|υσ|ων)$/.test(bareOf(c.lemma)) || !letters.startsWith(bareOf(c.lemma).slice(0, -2))) continue;
      for (const e of parser.lexicon.get(letters) ?? []) {
        if (!e.pos.includes('ADV') || owned(e.lemma, 'ADV')) continue;
        out.push(beside(e.lemma, 'ADV', VIA_ADVERB));
      }
    }
  }
  // a comparative or superlative under its positive and its own lemma, with no candidate of either needed (story mw-u2w5klk.662: Gen.3:1#20 φρονιμώτατος, Gen.29:16#9 μείζονι, Gen.44:2#12 νεωτέρου)
  if (parser) {
    for (const { lemmas, seed } of degreeFamilies(letters, parser)) {
      for (const reading of adjectiveReadings(seed, form)) for (const lemma of lemmas) if (!owned(lemma, reading)) out.push(beside(lemma, reading, VIA_DEGREE));
    }
  }
  // a possessive's readings: the same widening as the adjectives' above (`adjectiveReadings`), in the possessor's person the lemma has
  for (const c of [...out]) {
    // Morpheus's A- code of ἐμός, ἡμέτερος or ὑμέτερος (ἡμέτερος A-NPN) is offered as the S- codes the choices use (story mw-u2w5klk.857); σός's A- code stays no reading
    const aCoded = /^A-[NGDAV][SP][MFN]$/.test(c.morph) && A_CODED_POSSESSIVES.has(c.lemma.normalize('NFC'));
    if (!c.morph.startsWith('S-') && !aCoded) continue;
    // the possessive's branch of `adjectiveReadings` takes any S- code of the lemma: the lemma names the possessor's person
    const seed = aCoded ? { ...c, morph: 'S-1SNSM' } : c;
    for (const reading of adjectiveReadings(seed, form)) if (!owned(c.lemma, reading)) out.push(beside(c.lemma, reading, VIA_POSSESSIVE));
  }
  // a possessive where no candidate of the word is of its lemma (story mw-u2w5klk.590, .631): TAGNT has no row for σῶν, σὴ, σῆς, ἡμετέρων, ὑμετέρᾳ or ἐμῇ, so the rule above had no possessive to widen and the model's was a guess. A lower-case form
  // that is the lemma's stem and an ending, and not a short pronoun (σου, σοι, σε, ἐμοῦ, ἐμοί, ἐμέ), is offered every case, number and gender its ending has, beside what the word had
  if (!isCapital(form) && !SHORT_PRONOUNS.has(letters) && !PRONOUN_FORMS.has(letters)) {
    for (const lemma of NO_CANDIDATE_POSSESSIVES) {
      if (out.some((c) => c.lemma.normalize('NFC') === lemma)) continue;
      const seed = beside(lemma, 'S-2SASN', VIA_POSSESSIVE);
      for (const reading of adjectiveReadings(seed, form)) if (!owned(lemma, reading)) out.push(beside(lemma, reading, VIA_POSSESSIVE));
    }
  }
  return missedReadings(out, form, parser);
}

export const VIA_NUMERAL_FEMININE = 'the feminine of the numeral adjective χίλιοι (χιλίαν, χιλίας): a noun in -ιάς (χιλιάς, the thousand) has the same ending and hides it';
export const VIA_CONTRACTED_NOMINATIVE = 'a masculine in -ρρος: the contracted -ρρους is its nominative singular beside its accusative plural (χειμάρρους)';
export const VIA_GENITIVE_ACCUSATIVE = 'a first-declension feminine in -α: the -ας of its genitive singular is also its accusative plural (ὑδρείας)';
export const VIA_PLURAL_IS = 'a noun in -ις: its plural in -εις is the nominative, the vocative and the accusative alike (πράξεις)';
export const VIA_LOST_LETTER = 'a spelling of Swete\'s that lost a letter of the lemma (Λευείας for Λευείτας, the Levites in the accusative)';
export const VIA_CONTRACTED_PARTICIPLE = 'the present participle of a verb in -ίημι in -ιών, -ιόντων, -ιοῦσα (συνιόντων: συνίημι, to understand): TAGNT and Morpheus have the verb in -ιέντ- only';
export const VIA_NAME_WRITTEN_I = 'a name Swete writes with ι where the other books write ει (Haggai\'s Δαρίου for Δαρείου, the king Δαρεῖος, whom the form-built names Δαρίος and Δαρίας do not give)';
export const VIA_NAME_WITH_PHI = 'a name TAGNT lists under the other name its letters spell (Ἀσάφ, the psalmist, under Ἀσά, the king): the form itself in each case of the masculine';
export const VIA_ACCENTED_LEMMA = 'a lemma the rules write with no breathing (αριήλ) is no lemma: the common noun ἀριήλ (the altar hearth) in lower case, the name Ἀριήλ in either; the rules\' own is hidden';
/**
 * The lemmas the rules write with no breathing or capital where Swete's print has them (story mw-u2w5klk.788): αριήλ is the name Ἀριήλ, Ariel (1Ch.11:22#17 ἀριὴλ, the lions of Moab's Ariel, which Swete writes in lower case too)
 * and the common noun ἀριήλ, the altar hearth (Eze.43:15#3); the rules' own is hidden (`madeUp`) beside them. The lemma, by NFC, to the lemmas offered: a capital form is offered the name alone.
 */
const UNBREATHED_LEMMAS: ReadonlyMap<string, readonly string[]> = new Map<string, readonly string[]>([['αριήλ'.normalize('NFC'), ['ἀριήλ'.normalize('NFC'), 'Ἀριήλ'.normalize('NFC')]]]);
const NAME_IN_LOWER_CASE: ReadonlySet<string> = new Set(['Ἀριήλ'].map((l) => l.normalize('NFC')));
/** The numeral adjectives the rules give no feminine of when a noun of the same stem (χιλιάς) is the only reading: TAGNT's lemma, by NFC. Only a lemma the New Testament has is offered. */
const NUMERAL_FEMININES: readonly string[] = ['χίλιοι'].map((l) => l.normalize('NFC'));
/** The endings of the contracted present active participle of a verb in -ίημι (συνιόντος, συνιοῦσα) after its prefix and ι, bare, each with the codes it is; -ντων is also the imperative's third plural. The nominative in -ιών and -ιον is left out (ἀφίων, πάριον are other words), the dative plural is `participleDativeReadings`'s. */
const IEMI_PARTICIPLE_ENDINGS: Endings = [
  ['οντοσ', ['GSM', 'GSN']], ['οντι', ['DSM', 'DSN']], ['οντα', ['ASM', 'NPN', 'APN', 'VPN']], ['οντεσ', ['NPM', 'VPM']], ['οντων', ['GPM', 'GPN']], ['οντασ', ['APM']],
  ['ουσα', ['NSF', 'VSF']], ['ουσησ', ['GSF']], ['ουση', ['DSF']], ['ουσαν', ['ASF']], ['ουσαι', ['NPF', 'VPF']], ['ουσων', ['GPF']], ['ουσαισ', ['DPF']], ['ουσασ', ['APF']],
];
/**
 * Where TAGNT writes one name with another's letters (Ἀσάφ for the king Ἀσά, Mat.1:7), the name the form itself spells leads the listing (story mw-u2w5klk.960, .817: Ezr.2:4#3's singers are Ἀσάφ's sons, and the king's
 * count is Matthew's). And the king the rules' own table knows by Haggai's spelling (Δαρίου, Δαρεῖος) leads the names the form makes up (Δαρίας, Δαρίος; story mw-u2w5klk.987). The order only: no reading is added or dropped.
 */
function ownSpellingFirst(candidates: WordCandidate[]): WordCandidate[] {
  const spelled = new Set(candidates.filter((c) => c.via?.includes(VIA_NAME_WITH_PHI) || c.via?.includes(VIA_NAME_WRITTEN_I)).map((c) => c.lemma));
  return spelled.size === 0 ? candidates : [...candidates.filter((c) => spelled.has(c.lemma)), ...candidates.filter((c) => !spelled.has(c.lemma))];
}

interface FormReading {
  lemma: string;
  morphs: readonly string[] | 'name';
  via: string;
  /** the lemma is in no lexicon (TBESG and TAGNT lack the king Δαρεῖος: the New Testament never names him), so the lexicon is not asked for it; the form must be a capital */
  unlisted?: boolean;
}
/** The readings no rule offers for a form, by its letters (bare, final sigma σ): the lemma, and the parsings (or 'name': the masculine in each case, indeclinable). */
const FORM_READINGS: ReadonlyMap<string, FormReading> = new Map<string, FormReading>([
  ['λευειασ', { lemma: 'Λευΐτης'.normalize('NFC'), morphs: ['N-APM'], via: VIA_LOST_LETTER }],
  ['ασαφ', { lemma: 'Ἀσάφ'.normalize('NFC'), morphs: 'name', via: VIA_NAME_WITH_PHI }],
  ['δαριου', { lemma: 'Δαρεῖος'.normalize('NFC'), morphs: ['N-GSM'], via: VIA_NAME_WRITTEN_I, unlisted: true }],
]);

/**
 * THE rule for a form the listing leaves a reading out of (story mw-u2w5klk.788, a fold of .776, .783, .784, .785 and .786: a Builder had no right candidate and guessed). Each is a reading added beside the others:
 *   - the feminine of χίλιοι (2Ch.1:6#21 χιλίαν: only the noun χιλιάς, whose ending is the same; the adjective's own was hidden as another ending of that noun's stem): TAGNT's lemma, the feminine's cases;
 *   - the plural of a noun in -ις in -εις (2Ch.28:26#8 πράξεις: TAGNT shows the accusative alone): the nominative, the vocative and the accusative, in the gender the candidate has;
 *   - the contracted present participle of a verb in -ίημι (2Ch.30:22#11 συνιόντων: σύνειμι alone): the verb TBESG has, in each case the ending is (`IEMI_PARTICIPLE_ENDINGS`);
 *   - a form of `FORM_READINGS`: Λευείας (2Ch.29:25#4, Λευΐτης N-APM) and Ἀσάφ (2Ch.29:30#18, which TAGNT lists under Ἀσά, the king);
 *   - ἀριήλ (the rules' lemma has no breathing, 1Ch.11:22#17, Eze.43:15#3): the name Ἀριήλ and, in lower case, the common noun ἀριήλ, the altar hearth; the rules' αριήλ is hidden.
 */
function missedReadings(candidates: readonly WordCandidate[], form: string, parser: Pick<Parser, 'lexicon' | 'ntPos'> | undefined): WordCandidate[] {
  let out = [...candidates];
  const owned = (lemma: string, morph: string): boolean => out.some((c) => c.morph === morph && c.lemma === lemma);
  const letters = bareOf(form);
  const nfc = (s: string): string => s.normalize('NFC');
  if (parser && /^χιλι/.test(letters) && !isCapital(form)) {
    const seed = beside('χίλιος'.normalize('NFC'), 'A-ASN', VIA_NUMERAL_FEMININE);
    for (const lemma of NUMERAL_FEMININES) {
      if (!parser.ntPos.has(lemma)) continue;
      // the accent is on the ι (χιλίαν, χιλίας, χιλίᾳ), not on the α: χίλια is the neuter plural, χιλιάς the noun
      if (!stemAccented(form, 4) || stemAccented(form, 3)) continue;
      for (const reading of adjectiveReadings(seed, form)) if (/^A-..F$/.test(reading) && !owned(lemma, reading)) out.push(beside(lemma, reading, VIA_NUMERAL_FEMININE));
    }
  }
  for (const c of [...out]) {
    const nouns = /^N-[NVA]P([MF])$/.exec(c.morph);
    if (!nouns || c.hidden || isCapital(c.lemma) || !/ισ$/.test(bareOf(c.lemma)) || letters !== `${bareOf(c.lemma).slice(0, -2)}εισ`) continue;
    for (const k of 'NVA') if (!owned(c.lemma, `N-${k}P${nouns[1]}`)) out.push(beside(c.lemma, `N-${k}P${nouns[1]}`, VIA_PLURAL_IS));
  }
  // the nominative singular of a masculine in -ρρος is written contracted, -ρρους, as its accusative plural is (ὁ χειμάρρους οὗτος, 2Ki.3:17#14; story mw-u2w5klk.949)
  for (const c of [...out]) {
    const lemma = bareOf(c.lemma);
    if (c.hidden || !c.morph.startsWith('N-') || !/ρροσ$/.test(lemma) || letters !== `${lemma.slice(0, -2)}ουσ` || owned(c.lemma, 'N-NSM')) continue;
    if ((parser?.lexicon.get(lemma) ?? []).some((e) => e.lemma === c.lemma && /(^|[^A-Z])N-M($|[^A-Z])/.test(e.pos))) out.push(beside(c.lemma, 'N-NSM', VIA_CONTRACTED_NOMINATIVE));
  }
  // the -ας of a first-declension feminine in -α (ὑδρία, σοφία, ἡμέρα) is its genitive singular and its accusative plural (story mw-u2w5klk.744: Jdg.7:16#16 ὑδρείας, which the rules read as the genitive alone, and
  // Morpheus as another lemma's accusative); the iota is the lemma's whether Swete writes it ι or ει, and a noun in -σσα or -ττα has -ης in the genitive, so its -ας is the plural alone
  {
    const spelled = (b: string): string => b.replaceAll('ει', 'ι');
    for (const c of [...out]) {
      const pure = /[ιερ]α$/.test(bareOf(c.lemma));
      if (c.hidden || isCapital(c.lemma) || !/ασ$/.test(letters) || !/α$/.test(bareOf(c.lemma)) || spelled(letters.slice(0, -2)) !== spelled(bareOf(c.lemma).slice(0, -1))) continue;
      const other = c.morph === 'N-GSF' ? 'N-APF' : c.morph === 'N-APF' && pure ? 'N-GSF' : undefined;
      if (other && !owned(c.lemma, other)) out.push(beside(c.lemma, other, VIA_GENITIVE_ACCUSATIVE));
    }
  }
  if (parser) {
    const verb = /^(.{2,})ι(οντ\p{L}*|ουσ\p{L}*)$/u.exec(letters);
    const lemma = verb ? parser.lexicon.get(`${verb[1]}ιημι`)?.find((e) => /(^|[^A-Z])V($|[^A-Z])/.test(e.pos))?.lemma : undefined;
    if (verb && lemma) {
      const codes = codesOf(IEMI_PARTICIPLE_ENDINGS, verb[2], false);
      for (const code of codes) if (!owned(lemma, `V-PAP-${code}`)) out.push(beside(lemma, `V-PAP-${code}`, VIA_CONTRACTED_PARTICIPLE));
      if (verb[2] === 'οντων' && !owned(lemma, 'V-PAM-3P')) out.push(beside(lemma, 'V-PAM-3P', VIA_CONTRACTED_PARTICIPLE));
    }
    const own = FORM_READINGS.get(letters);
    if (own && (own.morphs !== 'name' || isCapital(form)) && (!own.unlisted || isCapital(form))) {
      const morphs = own.morphs === 'name' ? formNameCandidates(own.lemma).map((n) => n.morph).filter((m) => /^N-.SM$/.test(m)) : own.morphs;
      if (own.morphs === 'name' || own.unlisted || (parser.lexicon.get(bareOf(own.lemma)) ?? []).some((e) => e.lemma === own.lemma)) {
        for (const morph of morphs) if (!owned(own.lemma, morph)) out.push(beside(own.lemma, morph, own.via));
      }
    }
  }
  // the rules' lemma ἀριήλ has no breathing: the accented lemmas lead, so the vocative the listing derives is theirs too; `madeUp` hides the rules' own (UNBREATHED_LEMMAS)
  const rules = out.filter((c) => !c.hidden && UNBREATHED_LEMMAS.has(nfc(c.lemma)));
  const made: WordCandidate[] = [];
  for (const c of rules) {
    for (const lemma of UNBREATHED_LEMMAS.get(nfc(c.lemma)) ?? []) {
      if ((isCapital(lemma) && !isCapital(form) && !NAME_IN_LOWER_CASE.has(nfc(lemma))) || (!isCapital(lemma) && isCapital(form))) continue;
      if (owned(lemma, c.morph) || made.some((m) => m.lemma === lemma && m.morph === c.morph)) continue;
      made.push(beside(lemma, c.morph, VIA_ACCENTED_LEMMA));
    }
  }
  if (made.length) out = [...made.sort((x, y) => Number(isCapital(x.lemma)) - Number(isCapital(y.lemma))), ...out];
  return out;
}


export const VIA_NOUN_ADJECTIVE = 'an adjective TBESG heads only as a noun: the adjective in each case, number and gender its ending has (πίων, πυρίκαυστος, αἰχμάλωτος, λοιμός)';
export const VIA_COMPARATIVE_NOUN = 'a comparative the rules read as a noun: the adjective in each gender and case its ending has (πρεσβύτερος, πρεσβυτέρα the feminine)';
export const VIA_MASCULINE_IAS = 'a masculine in -ίας TBESG heads as a neuter: the masculine first declension in each case its ending has (ἐγκρυφίας)';
export const VIA_INDECLINABLE_WORD = 'an indeclinable noun TBESG heads (N:N) that Swete spells with a diphthong: the lemma in every case of every gender (εἵν for ἵν)';
export const VIA_POSSESSIVE = 'a possessive adjective: the same form in each gender and number its ending has (TAGNT tags only the ones it shows)';
export const VIA_ADJECTIVE_ENDING = 'an adjective: the same form in each gender, number and case its ending has (TAGNT tags only the ones it shows: καθαρόν as the neuter alone)';
export const VIA_DEGREE = 'a comparative or superlative: the positive\'s lemma (TAGNT\'s) and its own (TBESG\'s, Morpheus\'s), each with the degree\'s parsing and the gender, number and case the ending has (φρονιμώτατος, μείζονι, νεωτέρου)';
export const VIA_ADVERB = 'the adverb TBESG heads of its own: the neuter of the adjective is also the adverb (ὕστερον)';
/** The possessive adjectives TAGNT tags S- (and σφέτερος, the third person's, which it has no row for): each lemma's stem in bare letters, the possessor's person and number its code opens with, and whether the feminine singular is in -α (after ε, ι, ρ: ἡμετέρα) or -η (σή). By NFC lemma. */
const POSSESSIVES: ReadonlyMap<string, readonly [stem: string, possessor: string, alpha: boolean]> = new Map(
  ([['σός', 'σ', '2S', false], ['ἐμός', 'εμ', '1S', false], ['ἡμέτερος', 'ημετερ', '1P', true], ['ὑμέτερος', 'υμετερ', '2P', true], ['σφέτερος', 'σφετερ', '3P', true]] as const).map(([lemma, stem, possessor, alpha]) => [lemma.normalize('NFC'), [stem, possessor, alpha]]),
);
/** The possessives whose A- codes `adjectiveReadings` leaves alone: TAGNT's own S- code is theirs (the rules' A-ASN of σός is no reading; the A- code of the other three is offered S- codes in `shapeReadings`, story mw-u2w5klk.857). ἡμός, ὑμός and σφέτερος, Morpheus's lemmas, have A- codes, widened as any adjective. */
const S_CODED_POSSESSIVES: ReadonlySet<string> = new Set(['σός', 'ἐμός', 'ἡμέτερος', 'ὑμέτερος'].map((l) => l.normalize('NFC')));
/** The possessives whose A- code Morpheus gives (ἡμέτερος A-NPN) and the choices write S- (S-1PNPN): `shapeReadings` offers the S- codes beside it. σός is not one: its A- code is no reading (tests/unit/lxx-possessive.test.ts). */
const A_CODED_POSSESSIVES: ReadonlySet<string> = new Set(['ἐμός', 'ἡμέτερος', 'ὑμέτερος'].map((l) => l.normalize('NFC')));
/** The possessives a form with none of its lemma's candidates is offered (σῶν, ἡμετέρων, ἐμῇ): in the order of their stems. */
const NO_CANDIDATE_POSSESSIVES: readonly string[] = ['σός', 'ἐμός', 'ἡμέτερος', 'ὑμέτερος', 'σφέτερος'].map((l) => l.normalize('NFC'));
/** The forms of ἐμός that are the personal pronoun's too (ἐμοῦ, ἐμοί, ἐμέ), bare: TAGNT tags them ἐγώ, and the pronoun is their reading before the possessive's (`SHORT_PRONOUNS` has the weak forms). */
const PRONOUN_FORMS: ReadonlySet<string> = new Set(['εμου', 'εμοι', 'εμε']);

/**
 * The superlatives in -ιστος that are no regular formation, by what stands before their mark (μέγιστος: μεγ-, πλεῖστος: πλε-, βέλτιστος, κάλλιστος, ἔχθιστος), bare: the positive's lemma and the superlative's own. TBESG has no
 * βέλτιστος, κάλλιστος or ἔχθιστος, and TAGNT lemmatizes each under the positive (ἀγαθός, καλός, ἐχθρός), so the guess rows of the Septuagint write either; both are offered (story mw-u2w5klk.662). NFC.
 */
const IRREGULAR_SUPERLATIVES: ReadonlyMap<string, readonly string[]> = new Map(
  ([['μεγ', 'μέγας', 'μέγιστος'], ['πλε', 'πολύς', 'πλεῖστος'], ['βελτ', 'ἀγαθός', 'βέλτιστος'], ['καλλ', 'καλός', 'κάλλιστος'], ['εχθ', 'ἐχθρός', 'ἔχθιστος']] as const).map(([stem, ...lemmas]) => [stem, lemmas.map((l) => l.normalize('NFC'))]),
);
/**
 * The comparatives in -ων that are no regular formation, by the stem their endings follow (μείζονι: μειζ-, πλείους: πλει-, βελτίονι: βελτι-), bare: the lemma whose endings they are (TBESG's μείζων; TAGNT's 'πλείων, πλεῖον'),
 * the positive's lemma and the comparative's own, in the order the lemmas are offered (story mw-u2w5klk.662).
 */
const IRREGULAR_COMPARATIVES: ReadonlyArray<readonly [stem: string, seed: string, lemmas: readonly string[]]> = ([
  ['μειζ', 'μείζων', ['μέγας', 'μείζων']],
  ['πλει', 'πλείων', ['πολύς', 'πλείων, πλεῖον']],
  ['βελτι', 'βελτίων', ['ἀγαθός', 'βελτίων']],
  // no positive of their own to offer: the comparative alone, with the Septuagint's ττ for σσ (ἧττον, Job 13:10; not χείρων, whose letters are χειρῶν, the hands')
  ['ηττ', 'ἥσσων', ['ἥσσων']],
  ['ελαττ', 'ἐλάσσων', ['ἐλάσσων']],
  ['κρειττ', 'κρείσσων', ['κρείσσων']],
] as const).map(([stem, seed, lemmas]) => [stem, seed.normalize('NFC'), lemmas.map((l) => l.normalize('NFC'))] as const);

/**
 * THE rule for the lemma a degree form's readings carry (story mw-u2w5klk.662, a fold of .657 and .658): TAGNT lemmatizes a comparative or superlative under its positive (νέος A-ASN-C for νεώτερον, μέγας for μείζονι) and TBESG and
 * Morpheus head the comparative (μείζων, νεώτερος), while a form with no candidate of either (φρονιμώτατος, ἰσχυρότεραι, βέλτιστα) was read from nothing. So a form that is a degree's mark with an ending (-τερ-, -τατ- of the regular
 * formation, -ιστ- of the irregular superlatives, a comparative in -ων's endings) is offered, each case, number and gender its ending has, with the degree's parsing (-C, -S), under the positive's lemma (the lexicon's, whose stem
 * and connecting vowel the form shows: ἰσχυρ-ότερ-αι, ἀσεβ-έστατ-ε, ἀφρ-ον-έστατ-ος) and under the degree's own lemma where it is a word of its own (μείζων, βέλτιστος). Each is a family: the lemmas, and the candidate whose
 * endings `adjectiveReadings` reads. `letters` are the form's bare letters.
 */
function degreeFamilies(letters: string, parser: Pick<Parser, 'lexicon'>): Array<{ lemmas: string[]; seed: WordCandidate }> {
  const families: Array<{ lemmas: string[]; seed: WordCandidate }> = [];
  const family = (lemmas: readonly string[], seedLemma: string, degree: '-C' | '-S'): void => {
    if (lemmas.length > 0) families.push({ lemmas: [...lemmas], seed: beside(seedLemma, `A-NSM${degree}`, VIA_DEGREE) });
  };
  const mark = DEGREE_MARK.exec(letters);
  // a comparative in -ων has no mark in its endings: a form with one (βέλτιστα, πλεῖστος) is the superlative of the stem
  if (!mark) for (const [stem, seed, lemmas] of IRREGULAR_COMPARATIVES) if (SPELLED(letters).startsWith(stem)) family(lemmas, seed, '-C');
  if (!mark) return families;
  const [, prefix, kind] = mark;
  if (kind === 'ιστ') {
    const lemmas = IRREGULAR_SUPERLATIVES.get(prefix);
    if (lemmas) family(lemmas, lemmas[0], '-S');
    return families;
  }
  // the positive: an -ος adjective after its connecting vowel (ἰσχυρ-ο-τερ-, φρονιμ-ω-τατ-), an adjective in -ής after -ες- (ἀσεβ-ές-τατ-) and one in -ων after -ον-ες- (ἀφρ-ον-έστατ-ος)
  const stems = /[οω]$/.test(prefix) ? [`${prefix.slice(0, -1)}οσ`] : prefix.endsWith('εσ') ? [`${prefix.slice(0, -2)}ησ`, ...(prefix.endsWith('ονεσ') ? [`${prefix.slice(0, -4)}ων`] : [])] : [];
  const lemmas = new Set<string>();
  for (const key of stems) {
    if (key.length < 4) continue;
    for (const e of parser.lexicon.get(key) ?? []) {
      // an adjective TBESG heads as a noun (G:N-N λεπτός, the coin) is the positive too where the connecting vowel and the mark follow its -ος (Dan.2:35#22 λεπτότερον, story mw-u2w5klk.707)
      if (bareOf(e.lemma) === key && !e.contracted && (/(^|[^A-Z])A($|[^A-Z])/.test(e.pos) || (key.endsWith('οσ') && /(^|[^A-Z])N-[MFN]($|[^A-Z])/.test(e.pos)))) lemmas.add(e.lemma.normalize('NFC'));
    }
  }
  for (const lemma of lemmas) family([lemma], lemma, kind === 'τερ' ? '-C' : '-S');
  // a superlative of a comparative TBESG heads (ἐξώτερος: ἐξωτάτου, 1Ki.6:29#12; story mw-u2w5klk.716): the comparative, and the superlative's own lemma, its -τερος made -τατος, which TBESG has no row of (its ἐξωτάτω is no part of speech)
  if (kind === 'τατ' && prefix.length >= 3) {
    for (const e of parser.lexicon.get(`${prefix}τεροσ`) ?? []) {
      if (bareOf(e.lemma) !== `${prefix}τεροσ` || e.contracted || !/(^|[^A-Z])A($|[^A-Z])/.test(e.pos)) continue;
      const comparative = e.lemma.normalize('NFC');
      const own = comparative.replace(/τερος$/u, 'τατος');
      family([comparative, own], own, '-S');
    }
  }
  return families;
}

type Endings = ReadonlyArray<readonly [string, readonly string[]]>;
/** The endings of an adjective in -ος, -η/-α, -ον (σός, σή, σόν; ἡμέτερος, ἡμετέρα) except the feminine singular, in bare letters (final sigma σ, no iota subscript), each with the case, number and gender codes the ending is. */
const OS_ENDINGS: Endings = [
  ['οσ', ['NSM']], ['ε', ['VSM']], ['ον', ['ASM', 'NSN', 'ASN', 'VSN']], ['ου', ['GSM', 'GSN']], ['ω', ['DSM', 'DSN']],
  ['οι', ['NPM', 'VPM']], ['ων', ['GPM', 'GPF', 'GPN']], ['οισ', ['DPM', 'DPN']], ['ουσ', ['APM']],
  ['α', ['NPN', 'APN', 'VPN']], ['αι', ['NPF', 'VPF']], ['αισ', ['DPF']],
];
/** The feminine singular's endings: -η, -ης, -ῃ, -ην (σή) or -α, -ας, -ᾳ, -αν (ἡμετέρα). The -ας of the alpha stems is also the accusative plural. */
const OS_FEMININE: Readonly<Record<'eta' | 'alpha', Endings>> = {
  eta: [['η', ['NSF', 'VSF', 'DSF']], ['ησ', ['GSF']], ['ην', ['ASF']], ['ασ', ['APF']]],
  alpha: [['α', ['NSF', 'VSF', 'DSF']], ['ασ', ['GSF', 'APF']], ['αν', ['ASF']]],
};
/** The endings of a masculine in -ίας after its stem through the iota (ἐγκρυφίας: stem ἐγκρυφι), bare, each with the case, number and gender codes it is. */
const MASCULINE_IAS_ENDINGS: Endings = [
  ['ασ', ['NSM', 'APM']], ['α', ['VSM', 'DSM']], ['αν', ['ASM']], ['ου', ['GSM']], ['αι', ['NPM', 'VPM']], ['ων', ['GPM']], ['αισ', ['DPM']],
];
/** A form's nasal as the Septuagint writes it, ν unassimilated before a velar or a labial (ἐνκρυφίαν for ἐγκρυφίας, πανμιγέσιν for παμμιγής), in bare letters: γ before κ, ξ, χ or γ and μ before π, β, φ, ψ or μ are written ν, so the two spellings meet. */
const SPELLED = (bare: string): string => nasalsOf(bare).replace(/σσ/gu, 'ττ');
const nasalsOf = (bare: string): string => bare.replace(/γ(?=[κξχγ])/gu, 'ν').replace(/μ(?=[πβφψμ])/gu, 'ν');

/** The endings of an adjective in -ής, -ές (ἀληθής, ἀσεβής) after its stem, bare: ἀληθῆ is the accusative singular of the masculine and feminine and the neuter plural, ἀσεβεῖς the nominative, vocative and accusative plural of both. */
const ES_ENDINGS: Endings = [
  ['ησ', ['NSM', 'NSF']], ['εσ', ['NSN', 'ASN', 'VSN', 'VSM', 'VSF']], ['ουσ', ['GSM', 'GSF', 'GSN']], ['ει', ['DSM', 'DSF', 'DSN']], ['η', ['ASM', 'ASF', 'NPN', 'APN', 'VPN']],
  ['εισ', ['NPM', 'NPF', 'VPM', 'VPF', 'APM', 'APF']], ['ων', ['GPM', 'GPF', 'GPN']], ['εσι', ['DPM', 'DPF', 'DPN']], ['εσιν', ['DPM', 'DPF', 'DPN']],
];
/**
 * The endings of an adjective in -ων (a comparative: βελτίων, κρείσσων, πλείων; σώφρων) after its stem, with the case, number and gender codes each is: the accusative singular in -ονα or contracted -ω, the
 * nominative and accusative plural in -ονες, -ονας or contracted -ους (βελτίους, Job.42:15#8), and the neuter plural in -ονα (μείζονα, σώφρονα), in bare letters.
 */
const ON_ADJECTIVE_ENDINGS: Endings = [
  ['ονοσ', ['GSM', 'GSF', 'GSN']], ['ονι', ['DSM', 'DSF', 'DSN']], ['ονα', ['ASM', 'ASF', 'NPN', 'APN', 'VPN']], ['ω', ['ASM', 'ASF']], ['ον', ['NSN', 'ASN', 'VSN', 'VSM', 'VSF']],
  ['ονεσ', ['NPM', 'NPF', 'VPM', 'VPF']], ['ονασ', ['APM', 'APF']], ['ουσ', ['NPM', 'NPF', 'VPM', 'VPF', 'APM', 'APF']],
  ['ονων', ['GPM', 'GPF', 'GPN']], ['οσι', ['DPM', 'DPF', 'DPN']], ['οσιν', ['DPM', 'DPF', 'DPN']],
];
/** The comparatives TAGNT lemmatizes as a noun (πρεσβύτερος: the elders), which the Septuagint uses as the adjective too (πρεσβυτέρα, the elder sister); a noun in -τερος that is none (κασσίτερος, ἴκτερος) is not read so. By NFC lemma. */
const COMPARATIVE_NOUNS: ReadonlySet<string> = new Set(['πρεσβύτερος'].map((l) => l.normalize('NFC')));
/**
 * The adjectives the Septuagint uses that TBESG heads only as a noun (story mw-u2w5klk.735): πίων (G:N, 'fat', of a land, a bread, oil), πυρίκαυστος and αἰχμάλωτος (G:N-M, 'burnt' and 'captive': one ending for the masculine and the feminine),
 * λοιμός (G:N-M, 'a pest', in the feminine λοιμή), λεπτός (G:N-N, the coin: 'thin', of a patch of the skin, Lev.13:30#20 λεπτή; story mw-u2w5klk.770). By NFC lemma, 'two' for an adjective whose feminine is its masculine's form, 'three' for one with a feminine of its own. A lemma is offered only when the lexicon has it.
 */
const NOUN_ADJECTIVES: ReadonlyMap<string, 'two' | 'three'> = new Map([
  ['πίων', 'two'],
  ['πυρίκαυστος', 'two'],
  ['αἰχμάλωτος', 'two'],
  ['λοιμός', 'three'],
  ['λεπτός', 'three'],
].map(([lemma, kind]) => [lemma.normalize('NFC'), kind as 'two' | 'three']));
/**
 * The adjectives that Morpheus declines in a table of nouns (μέλας is `N-NPM` for μέλανες), TBESG heading them G:A (story mw-u2w5klk.900); story mw-u2w5klk.936 added the others a sweep of data/lxx/morpheus/m12
 * against TBESG's G:A-only headings showed to be adjectives in the Septuagint's verses: νῆστις (Dan. "fasting"), τετράπους, ὕπαιθρος (Pro. "γωνίας ὑπαίθρου") and the number τέσσαρες. The sweep's real nouns are left out (δεκάτη,
 * ὤχρα, οἰνοχόη, θράσος, περίβλημα, ἐρεθιστής, ῥαφιδευτής, σιτοποιός, μοιχαλίς, and ὀπισθότονος, the disease, in Deu.), as are the substantives πορνοκόπος and ἀνδρόγυνος (Pro.), a noun as much as an adjective. By NFC lemma.
 */
const MORPHEUS_ADJECTIVES: ReadonlySet<string> = new Set(['μέλας', 'τάλας', 'νῆστις', 'τετράπους', 'ὕπαιθρος', 'τέσσαρες'].map((l) => l.normalize('NFC')));
export const VIA_MORPHEUS_ADJECTIVE = 'an adjective Morpheus declines in a noun\'s table: the noun\'s reading is the adjective\'s';
/** The lemmas in -ων that are a comparative (μείζων, βελτίων, κρείσσων, ἥσσων, χείρων, ἀμείνων, ῥᾴων, πλείων), bare: the others (σώφρων, κακόφρων, ἐλεήμων) are positives. */
const COMPARATIVE_ON = /(ιων|σσων|ττων|ζων|χειρων|αμεινων|ραων|πλεων)$/;
/** The endings that follow a degree's mark (-τερ- of the comparative, -τατ- and -ιστ- of the superlative: σοφώτερα, ἐλάχιστα): an adjective in -ος; the comparative's feminine is in -α (σοφωτέρα), the superlative's in -η. */
const DEGREE_MARK = /^(.+)(τερ|τατ|ιστ)(.*)$/;

/** The case, number and gender codes of the endings the `tail` of a form is, over the `endings` (each ending once); `subscript` is whether the form has an iota subscript. */
const codesOf = (endings: Endings, tail: string, subscript: boolean): string[] => {
  const codes = [...new Set(endings.filter(([e]) => e === tail).flatMap(([, codes]) => codes))];
  // -ω, -η and -α are the dative singular only with the iota subscript (ῷ, ῇ, ᾷ): bare letters have none, so the form's own decides (ἀριστερᾷ is not the neuter plural, ἀριστερά is not the dative)
  return ['ω', 'η', 'α'].includes(tail) ? codes.filter((code) => code.startsWith('DS') === subscript) : codes;
};
/** An -ος adjective's endings with the feminine singular its stem takes: -α after ε, ι or ρ (ἡμετέρα, ἰδία), -η after any other (ἄλλη, σοφή). `stem` is bare. */
const threeEndings = (alpha: boolean): Endings => [...OS_ENDINGS, ...OS_FEMININE[alpha ? 'alpha' : 'eta']];

/**
 * THE rule for an adjective's genders, numbers and cases (story mw-u2w5klk.485, a fold of .473 and .465; widened by story mw-u2w5klk.631, a fold of .619, .489, .469, .490 and .633): TAGNT shows a form in the gender it has there
 * (καθαρόν A-ASN, A-NSN: Job.22:25#9 is the masculine accusative; σόν S-2SASN: Pro.1:14#3 is the masculine), and Morpheus has a form of its own the New Testament does not show. For a candidate of an adjective whose form is the lemma's
 * stem and an ending, each other case, number and gender the ending is, in the candidate's degree (-C, -S) and, for a lemma in -ιστος or -τατος, the superlative's (-S) too:
 *   - a possessive (S-): the possessor's person and number the lemma has (σός, ἐμός, ἡμέτερος, ὑμέτερος, σφέτερος), all three genders of the table `threeEndings`;
 *   - an adjective in -ος (ἴδιος, ἀλλότριος, ἄλλος, ἡμός, ὑμός; any of the three genders, the feminine -α or -η by its stem);
 *   - an adjective in -ής, -ές (ἀληθῆ is the accusative masculine and feminine, ἀσεβεῖς the accusative plural) and in -ων (a comparative: μείζονα the neuter plural too);
 *   - a comparative or superlative whatever its lemma (σοφώτερα of σοφός, the superlative's -ιστα of ἐλάχιστος): the endings after the degree's mark.
 * Nothing for a noun, for the A- code of the four possessives TAGNT tags S-, for a code that is not an adjective's case, number and gender, nor for a form that is not the stem and an ending.
 */
function adjectiveReadings(c: WordCandidate, form: string): string[] {
  const lemma = c.lemma.normalize('NFC');
  const letters = bareOf(form);
  const subscript = form.normalize('NFD').includes('\u0345');
  const possessive = POSSESSIVES.get(lemma);
  if (possessive && /^S-[123][SP][NGDAV][SP][MFN]$/.test(c.morph)) {
    const [stem, possessor, alpha] = possessive;
    if (!letters.startsWith(stem)) return [];
    return codesOf(threeEndings(alpha), letters.slice(stem.length), subscript).map((cng) => `S-${possessor}${cng}`);
  }
  if (!/^A-[NGDAV][SP][MFN](-[CS])?$/.test(c.morph) || S_CODED_POSSESSIVES.has(lemma)) return [];
  // TAGNT writes the comparative's lemma with its neuter after a comma ('πλείων, πλεῖον'): the first is the stem's
  const bare = bareOf(c.lemma.split(',')[0]);
  const own = /-[CS]$/.exec(c.morph)?.[0] ?? '';
  // a lemma that is a superlative's is the superlative's reading too (ἐλάχιστος A-NPN-C is also A-NPN-S); TAGNT lemmatizes a comparative under its positive (νέος A-ASN-C for νεώτερον), so a lemma in -τερος is not offered -C beside the reading it has
  const degrees = [...new Set([own, ...(/(ιστοσ|τατοσ)$/.test(bare) ? ['-S'] : [])])];
  let codes: string[] = [];
  const mark = DEGREE_MARK.exec(letters);
  // TAGNT reads the -ονι, -ονα, -ονος of a two-ending compound (κακόφρονι, Pro.11:22#8) as a comparative's: with no degree's mark in the form and no comparative's lemma (μείζων, βελτίων, κρείσσων) it is the positive's too (story mw-u2w5klk.661)
  if (own === '-C' && !mark && bare.endsWith('ων') && !COMPARATIVE_ON.test(bare)) degrees.push('');
  if (own || degrees.length > 1) codes = mark ? codesOf(threeEndings(mark[2] === 'τερ'), mark[3], subscript) : [];
  if (codes.length === 0) {
    if (bare.endsWith('οσ') || bare.endsWith('ησ') || bare.endsWith('ων')) {
      const stem = bare.slice(0, -2);
      // the Septuagint's unassimilated nasal and ττ for σσ (πανμιγέσιν of παμμιγής, 2Ma.12:13#13; ἐλάττων of ἐλάσσων) still meet the lemma's stem
      if (SPELLED(letters).startsWith(SPELLED(stem))) {
        const tail = letters.slice(stem.length);
        codes = codesOf(bare.endsWith('οσ') ? threeEndings(/[ειρ]$/.test(stem)) : bare.endsWith('ησ') ? ES_ENDINGS : ON_ADJECTIVE_ENDINGS, tail, subscript);
        // a comparative's nominative in -ων is the masculine's and the feminine's (ἐλάττων, Dan.2:39#6: story mw-u2w5klk.662); no other adjective in -ων has it from a rule's reading, which gives it to a form that is the whole lemma
        if (codes.length === 0 && tail === 'ων' && own === '-C' && bare.endsWith('ων') && COMPARATIVE_ON.test(bare)) codes = ['NSM', 'NSF'];
        // and a two-ending adjective in -ων, a compound no lexicon has (φιλελεήμων, Tob.14:9#11), has the masculine's nominative for the feminine's (story mw-u2w5klk.699; a noun's A- reading is hidden first, `nounAsAdjective`)
        if (codes.length === 0 && tail === 'ων' && own === '' && bare.endsWith('ων') && !COMPARATIVE_ON.test(bare)) codes = ['NSM', 'NSF'];
      }
    }
  }
  if (codes.length === 0) return [];
  const base = c.morph.replace(/-[CS]$/, '');
  return degrees.flatMap((degree) => codes.map((code) => `${withCng(base, code)}${degree}`));
}

/** Whether one of the first `count` letters of a form carries an accent (acute, grave or circumflex): the forms of an adjective in -ύς never accent the stem (πόλεις and βάρει are not πολύς and βαρύς). */
function stemAccented(form: string, count: number): boolean {
  const letters = [...form.normalize('NFD').matchAll(/\p{L}[\u0300-\u036f]*/gu)].slice(0, count);
  return letters.some(([unit]) => /[\u0300\u0301\u0342]/.test(unit));
}

/** The endings of an adjective in -ύς after its stem (the form's bare letters without the stem's -ύς: πραΰς is πρα-, so πρα-εια is πραεῖα), each with the cases, numbers and genders it is. */
const UPSILON_ENDINGS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['εοσ', ['GSM', 'GSN']], ['ει', ['DSM', 'DSN']], ['υν', ['ASM']], ['υ', ['VSM', 'NSN', 'ASN', 'VSN']], ['εισ', ['NPM', 'VPM', 'APM']], ['εων', ['GPM', 'GPN']], ['εσι', ['DPM', 'DPN']],
  ['εσιν', ['DPM', 'DPN']], ['εα', ['NPN', 'VPN', 'APN']], ['εια', ['NSF', 'VSF', 'DSF']], ['ειασ', ['GSF', 'APF']], ['ειαν', ['ASF']], ['ειαι', ['NPF', 'VPF']], ['ειων', ['GPF']], ['ειαισ', ['DPF']],
  ['υσ', ['NSM']],
];

/**
 * The numbers the letters with a tick stand for (`β᾽` is 2, `φ᾽` 500: Swete prints a numeral so), each as the cardinal TAGNT has it (an indeclinable's A-NUI, or the cases of εἷς, τρεῖς, τέσσαρες) and as the ordinal
 * the day or the year of a date takes (ἐν τῇ ἡμέρᾳ τῇ β᾽ is τῇ δευτέρᾳ). By the letter; the stigma and the koppa have their two forms.
 */
const LETTER_NUMERALS: Readonly<Record<string, readonly [cardinal: string, ordinal: string]>> = {
  α: ['εἷς', 'πρῶτος'], β: ['δύο', 'δεύτερος'], γ: ['τρεῖς', 'τρίτος'], δ: ['τέσσαρες', 'τέταρτος'], ε: ['πέντε', 'πέμπτος'], ϛ: ['ἕξ', 'ἕκτος'], ς: ['ἕξ', 'ἕκτος'], ζ: ['ἑπτά', 'ἕβδομος'],
  η: ['ὀκτώ', 'ὄγδοος'], θ: ['ἐννέα', 'ἔνατος'], ι: ['δέκα', 'δέκατος'], κ: ['εἴκοσι', 'εἰκοστός'], λ: ['τριάκοντα', 'τριακοστός'], μ: ['τεσσαράκοντα', 'τεσσαρακοστός'],
  ν: ['πεντήκοντα', 'πεντηκοστός'], ξ: ['ἑξήκοντα', 'ἑξηκοστός'], ο: ['ἑβδομήκοντα', 'ἑβδομηκοστός'], π: ['ὀγδοήκοντα', 'ὀγδοηκοστός'], ϙ: ['ἐνενήκοντα', 'ἐνενηκοστός'], ϟ: ['ἐνενήκοντα', 'ἐνενηκοστός'],
  ρ: ['ἑκατόν', 'ἑκατοστός'],
  σ: ['διακόσιοι', ''], τ: ['τριακόσιοι', ''], υ: ['τετρακόσιοι', ''], φ: ['πεντακόσιοι', ''], χ: ['ἑξακόσιοι', ''], ψ: ['ἑπτακόσιοι', ''], ω: ['ὀκτακόσιοι', ''], ϡ: ['ἐνακόσιοι', ''],
};
/** The cases of the cardinals that decline (εἷς, τρεῖς, τέσσαρες) that a numeral in a list or a count stands in: the nominative and the accusative, each gender. */
const DECLINED_CARDINALS: Readonly<Record<string, readonly string[]>> = {
  εἷς: ['NSM', 'NSF', 'NSN', 'ASM', 'ASF', 'ASN'],
  τρεῖς: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  τέσσαρες: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  διακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  τριακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  τετρακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  πεντακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  ἑξακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  ἑπτακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  ὀκτακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
  ἐνακόσιοι: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'],
};
/** What each letter of a numeral is worth (the stigma and the final sigma are 6, the koppa 90). */
const LETTER_VALUES: Readonly<Record<string, number>> = {
  α: 1, β: 2, γ: 3, δ: 4, ε: 5, ϛ: 6, ς: 6, ζ: 7, η: 8, θ: 9, ι: 10, κ: 20, λ: 30, μ: 40, ν: 50, ξ: 60, ο: 70, π: 80, ϙ: 90, ϟ: 90, ρ: 100, σ: 200, τ: 300, υ: 400, φ: 500, χ: 600, ψ: 700, ω: 800, ϡ: 900,
};
/** The indeclinable cardinals of 11 to 19 and their ordinals (TBESG heads ἕνδεκα and δώδεκα; the Septuagint's ἑκκαίδεκα, τρισκαίδεκα and the rest are the form its own lemma, story mw-u2w5klk.709), by the units' value. */
const TEENS: Readonly<Record<number, readonly [cardinal: string, ordinal: string]>> = {
  1: ['ἕνδεκα', 'ἑνδέκατος'], 2: ['δώδεκα', 'δωδέκατος'], 3: ['τρισκαίδεκα', 'τρισκαιδέκατος'], 4: ['τεσσαρεσκαίδεκα', 'τεσσαρεσκαιδέκατος'], 5: ['πεντεκαίδεκα', 'πεντεκαιδέκατος'], 6: ['ἑκκαίδεκα', 'ἑκκαιδέκατος'],
  7: ['ἑπτακαίδεκα', 'ἑπτακαιδέκατος'], 8: ['ὀκτωκαίδεκα', 'ὀκτωκαιδέκατος'], 9: ['ἐννεακαίδεκα', 'ἐννεακαιδέκατος'],
};
/** The other lemmas TBESG has for a number of 11 to 19, with the parsings they take (δεκατέσσαρες declines like τέσσαρες), by the units' value. */
const TEEN_VARIANTS: Readonly<Record<number, ReadonlyArray<{ lemma: string; morphs: readonly string[] }>>> = {
  4: [{ lemma: 'δεκατέσσαρες', morphs: ['NPM', 'NPF', 'NPN', 'APM', 'APF', 'APN'].map((c) => `A-${c}`) }],
  5: [{ lemma: 'δεκαπέντε', morphs: ['A-NUI'] }],
  8: [{ lemma: 'δεκαοκτώ', morphs: ['A-NUI'] }],
};
/** A letter and the tick after it: the apostrophe (᾽ U+1FBD), the numeral sign (ʹ U+0374), the right quotation mark and a plain apostrophe. */
const LETTER_WITH_TICK = /^([α-ωϛϙϟϡ])[᾽ʹʹ’']$/u;
/** Two letters or more and the tick: ιβ᾽ (12), κθ᾽ (29), ξβ᾽ (62). */
const LETTERS_WITH_TICK = /^([α-ωϛϙϟϡ]{2,})[᾽ʹʹ’']$/u;

/**
 * The readings of a word that is a letter, or letters, and a tick: the number it stands for, the cardinal and the ordinal (see LETTER_NUMERALS); none for any other word. `form` is any spelling. Letters of more than one are a number when each is worth no more than
 * the one before (ιβ᾽ is 12, ξβ᾽ 62; not ντ᾽): 11 to 19 is the one indeclinable compound (δώδεκα, τρισκαίδεκα: TEENS); from 20 the cardinal and the ordinal of each letter, the tens first (εἴκοσι, ἐννέα for κθ᾽), as the model chose a numeral in a count
 * (story mw-u2w5klk.779: the guess rows of Num.7:2#6, Deu.1:23#11, Jos.15:32#8, Dan.9:27#27, Jos.21:4#30).
 */
export function numeralReadings(form: string): Array<{ lemma: string; morph: string }> {
  const one = LETTER_WITH_TICK.exec(form.normalize('NFC').toLowerCase());
  const many = LETTERS_WITH_TICK.exec(form.normalize('NFC').toLowerCase());
  const letterReadings = (letter: string): Array<{ lemma: string; morph: string }> => {
    const pair = LETTER_NUMERALS[letter];
    if (!pair) return [];
    const out: Array<{ lemma: string; morph: string }> = [];
    const [cardinal, ordinal] = pair.map((l) => l.normalize('NFC'));
    for (const cng of DECLINED_CARDINALS[pair[0]] ?? []) out.push({ lemma: cardinal, morph: `A-${cng}` });
    if (!DECLINED_CARDINALS[pair[0]]) out.push({ lemma: cardinal, morph: 'A-NUI' });
    if (ordinal) for (const k of 'NGDA') for (const g of 'MFN') out.push({ lemma: ordinal, morph: `A-${k}S${g}` });
    return out;
  };
  if (one) return letterReadings(one[1]);
  if (!many) return [];
  const letters = [...many[1]];
  const values = letters.map((l) => LETTER_VALUES[l] ?? 0);
  if (values.some((v, i) => v === 0 || (i > 0 && v > values[i - 1]))) return [];
  const out: Array<{ lemma: string; morph: string }> = [];
  const total = values.reduce((a, b) => a + b, 0);
  if (total > 10 && total < 20 && letters.length === 2 && values[0] === 10) {
    const [cardinal, ordinal] = TEENS[values[1]]?.map((l) => l.normalize('NFC')) ?? [];
    if (cardinal) {
      out.push({ lemma: cardinal, morph: 'A-NUI' });
      // (TBESG's δεκατέσσαρες for 14, which declines, and its δεκαπέντε and δεκαοκτώ: the Septuagint's ιδ᾽ of Num.29:13#23 was chosen as the first)
      for (const alt of TEEN_VARIANTS[values[1]] ?? []) for (const r of alt.morphs) out.push({ lemma: alt.lemma.normalize('NFC'), morph: r });
      for (const k of 'NGDA') for (const g of 'MFN') out.push({ lemma: ordinal, morph: `A-${k}S${g}` });
    }
    return out;
  }
  for (const letter of letters) for (const r of letterReadings(letter)) if (!out.some((o) => o.lemma === r.lemma && o.morph === r.morph)) out.push(r);
  return out;
}

const changed = (word: PendingWord, candidates: WordCandidate[]): PendingWord =>
  candidates.length === word.candidates.length && candidates.every((c, i) => c === word.candidates[i]) ? word : { ...word, candidates, notes: [...word.notes, NOTE_COMPLETED] };

export const VIA_NOMINAL_TWIN = 'the same form: the nominative, accusative and vocative of a neuter are one, and a plural vocative is the nominative';

/**
 * THE rule for the cases a form shares (story mw-u2w5klk.630, a fold of .617, .468 and the twin guard of mw-u2w5klk.540): a neuter's nominative, accusative and vocative, in the singular and in the plural, are
 * one form, so a noun, an adjective or a participle read in one of them is read in the other two with the same lemma (ἀνυπόστατον's accusative has its nominative, γενόμενον's accusative its nominative: Ecc.3:15#2),
 * and a plural vocative of a masculine or feminine has its nominative; not where another lemma's candidate already has that parsing (the lemma-less row would be ambiguous). The layers' rules each offered one case; this is the one place that completes them,
 * run last on every candidate there is. A participle has no vocative asked of it, but its masculine accusative in -μενον has the neuter's accusative and nominative, and one in -ντα or -οτα the neuter plural's (`bare` is the form's letters). `candidates` are the word's readings (a `hidden` one is no reading); the result is what they lack.
 */
export function nominalTwinReadings(candidates: readonly WordCandidate[], bare = ''): Array<{ lemma: string; morph: string }> {
  const live = candidates.filter((c) => !c.hidden);
  const have = new Set(live.map((c) => `${c.lemma}|${c.morph}`));
  const parsings = new Set(live.map((c) => c.morph));
  const add: Array<{ lemma: string; morph: string }> = [];
  const need = (lemma: string, morph: string): void => {
    // as with the vocative and the nominative beside it (completeReadings), a parsing another lemma's candidate already has is not offered again: the listing's lemma-less row would be ambiguous
    if (have.has(`${lemma}|${morph}`) || parsings.has(morph)) return;
    have.add(`${lemma}|${morph}`);
    parsings.add(morph);
    add.push({ lemma, morph });
  };
  for (const c of live) {
    const cng = cngOf(c.morph);
    // a participle (V-2ADP-ASN) and not an infinitive (V-2APN, which cngOf reads as an accusative plural neuter)
    const participle = /^V-[^-]*P-/.test(c.morph);
    if (!cng || !(/^[NA]-/.test(c.morph) || participle)) continue;
    const [kase, number, gender] = cng;
    const cases = participle ? 'NA' : 'NAV';
    if (gender === 'N' && cases.includes(kase)) for (const other of cases) if (other !== kase) need(c.lemma, withCng(c.morph, `${other}${number}N`));
    if (kase === 'V' && number === 'P' && gender !== 'N' && !participle) need(c.lemma, withCng(c.morph, `N${number}${gender}`));
    // the masculine accusative of a participle is the neuter's too, in the one form (`bare`, the form's letters): -μενον (κινούμενον, γενόμενον) is the neuter singular, -ντα and -οτα (ὑπάρχοντα, γεγονότα) the neuter plural
    if (participle && kase === 'A' && number === 'S' && gender === 'M') {
      if (/μενον$/.test(bare)) for (const other of 'AN') need(c.lemma, withCng(c.morph, `${other}SN`));
      if (/(ντα|οτα)$/.test(bare)) for (const other of 'AN') need(c.lemma, withCng(c.morph, `${other}PN`));
    }
  }
  return add;
}

/** The word with the readings its own cases imply (`nominalTwinReadings`) beside its candidates. */
function withNominalTwins(word: PendingWord, form: string): PendingWord {
  const add = nominalTwinReadings(word.candidates, bareOf(form));
  return add.length === 0 ? word : changed(word, [...word.candidates, ...add.map((a) => beside(a.lemma, a.morph, VIA_NOMINAL_TWIN))]);
}

/** The word with the paradigm readings (`paradigmReadings`) beside its `candidates`, the invented lemmas the infinitive replaces left out; a word that had none and gains one is no longer 'no candidate'. */
function withParadigm(word: PendingWord, candidates: WordCandidate[], form: string, parser: Pick<Parser, 'lexicon'>): PendingWord {
  const { add, drop } = paradigmReadings(form, candidates, parser.lexicon);
  const kept = candidates.filter((c) => !drop.includes(c));
  for (const a of add) if (!kept.some((c) => bareOf(c.lemma) === bareOf(a.lemma) && c.morph === a.morph)) kept.push(beside(a.lemma, a.morph, VIA_PARADIGM));
  const done = changed(word, kept);
  return word.candidates.length || done === word ? done : { ...done, notes: done.notes.filter((n) => n !== NOTE_NO_CANDIDATE) };
}
