package fr.neodrive.studio.shell

/**
 * Configuration de la « coquille » d'application (accueil en tuiles + pages du site dans l'appli).
 * Pour les futures applis client et revendeur : même WebActivity, autre configuration (origine, tuiles, clés de session).
 */
data class Tile(val path: String, val icon: String, val title: String, val text: String)
data class Group(val title: String, val tiles: List<Tile>)

object Shell {
    /** Seule origine où le code d'accès est injecté et où la navigation reste dans l'appli. */
    const val ORIGIN = "https://www.easydrive-auto.fr"
    val HOSTS = setOf("www.easydrive-auto.fr", "easydrive-auto.fr")
    /** Clés sessionStorage où les pages du site lisent le code d'accès du fondateur. */
    val PASSCODE_KEYS = listOf("nd_pc", "neodrive_crm_access", "neodrive_internal_access", "sav_pc")

    /** Mêmes sections que /organisation (accès fondateur). */
    val GROUPS = listOf(
        Group("Pilotage", listOf(
            Tile("/tableau-de-bord", "☀️", "Ma journée", "Rappels, livraisons, paiements, carte grise, candidats."),
            Tile("/pilotage", "📊", "Pilotage financier", "Chiffre d’affaires, marges et trésorerie."),
            Tile("/rentabilite", "💰", "Rentabilité", "Coût de revient, marge par voiture."),
            Tile("/performance", "🎯", "Performance", "Suivi quotidien et objectifs."),
            Tile("/giga", "🧠", "Giga Analyse", "Opportunités, menaces, croissance."),
            Tile("/organisation", "🏢", "Organisation", "Toutes les sections du site."),
        )),
        Group("Ventes et clients", listOf(
            Tile("/equipe", "📞", "Prospects (CRM)", "Clients à rappeler, appels, WhatsApp."),
            Tile("/reservations-admin", "📋", "Réservations", "Réservations et dates promises."),
            Tile("/clients", "⭐", "Clients et avis", "Suivi des clients livrés, avis Google."),
            Tile("/annonces-leboncoin", "🏷️", "Annonces Leboncoin", "Villes publiées et contacts reçus."),
            Tile("/espaces-admin", "🔐", "Espaces client / pro", "Comptes, documents, demandes SAV."),
            Tile("/mon-espace", "📱", "Appli client", "Mon espace (vue client)."),
            Tile("/espace-revendeur", "🤝", "NeoDrive Pro", "Appli revendeur."),
        )),
        Group("Stock, facturation, logistique", listOf(
            Tile("/stock-facturation", "🔁", "Stock et facturation", "Chaque voiture par VIN, factures."),
            Tile("/vehicules", "🚗", "Suivi des voitures", "Du conteneur jusqu’au client."),
            Tile("/conteneurs", "🚢", "Conteneurs", "Arrivages, documents d’import."),
            Tile("/planificateur", "🚚", "Tournées", "Livraisons et dépôts."),
            Tile("/logistique", "🏗️", "Logistique", "Dépotage, stockage, transport."),
            Tile("/logistique/dechargement", "⚠️", "Déchargement", "Procédure conteneurs."),
            Tile("/pieces/admin", "📦", "Pièces", "Commandes de pièces."),
            Tile("/carte-grise-admin", "📑", "Carte grise", "Dossiers et envoi à NK Services."),
            Tile("/stock", "🔧", "Ancien stock", "Occasions à remettre en état."),
        )),
        Group("SAV et qualité", listOf(
            Tile("/sav/admin", "🛠️", "SAV", "Demandes, diagnostics, réparations."),
            Tile("/litiges", "⚖️", "Litiges", "Dossiers et prochaine action."),
            Tile("/conformite", "🛡️", "Conformité", "Banques, organismes, justificatifs."),
        )),
        Group("Équipe et recrutement", listOf(
            Tile("/recrutement-admin", "🧑‍💼", "Recrutement", "Candidats, tests, automatique, offres."),
            Tile("/equipe-admin", "👥", "Équipe et accès", "Créer et couper les accès."),
            Tile("/livreur-admin", "🪪", "Prestataires", "Invitations, documents, contrats."),
            Tile("/livreur", "🧑‍✈️", "Espace prestataire", "Tournées, heures, documents."),
            Tile("/academy", "🎓", "Academy", "Formation closer."),
            Tile("/idees", "💡", "Idées", "Propositions d’amélioration."),
            Tile("/algerie", "🇩🇿", "NeoDrive Algérie", "Stratégie et test de marché."),
        )),
        Group("Contenu et Studio", listOf(
            Tile("/contenu", "🎬", "Contenu", "Photos, vidéos, catalogue."),
            Tile("/studio/bibliotheque", "📚", "Bibliothèque vidéo", "Rushes analysés (envoi : onglet Envois)."),
            Tile("/studio/fabrique", "🏭", "Fabrique TikTok", "10 vidéos proposées par jour."),
            Tile("/studio/video", "🎞️", "Studio vidéo", "Montage 9:16, sous-titres, voix off."),
            Tile("https://claude.ai/artifact/WvzEbdvfGZgBY1GktAUmEU", "📣", "Stratégie marketing", "S’ouvre dans le navigateur."),
        )),
    )

    fun isOwnHost(host: String?) = host != null && host.lowercase() in HOSTS
}
