# Sitemap (v1)

Screens and how they connect. Details: `../information-architecture.md`.

```mermaid
flowchart LR
  subgraph tabs ["Bottom tabs"]
    home["Home"]
    saves["Saves"]
    profile["Profile: account and money"]
  end

  subgraph homeTabs ["Home"]
    community["Community: follows, paid, creator activity"]
    mine["My content: your recipes and metrics"]
    search["Search: creators and recipes"]
  end

  subgraph savesView ["Saves"]
    folders["Folders"]
    allSaves["All saves grid"]
  end

  subgraph profileView ["Profile"]
    subs["Subscriptions you pay for"]
    earnings["Earnings and payouts"]
    sharing["Activity sharing setting"]
    settings["Settings: appearance, account"]
  end

  subgraph content ["Content screens"]
    creatorPage["Creator page: header, cadence, recipe grid with locks"]
    recipe["Recipe: full-screen video, overview"]
    sheet["Swipe-up sheet: ingredients and steps"]
    comments["Comments and I made this photos"]
    report["Report"]
    cook["Cook mode: step player"]
  end

  subgraph gates ["Gates"]
    signup["Sign-up wall after 10 seconds"]
    paywall["Paywall after 10 seconds"]
    checkout["Stripe web checkout"]
  end

  subgraph create ["Create"]
    newRecipe["New recipe: video, ingredients, steps, free or paid"]
    payoutSetup["Payouts setup, first paid recipe only"]
  end

  outside["Link from TikTok, Instagram or Google"]

  home --> community
  home --> mine
  home --> search
  saves --> folders
  saves --> allSaves
  profile --> subs
  profile --> earnings
  profile --> sharing
  profile --> settings

  outside --> creatorPage
  outside --> recipe
  community --> recipe
  community --> creatorPage
  search --> creatorPage
  search --> recipe
  folders --> recipe
  allSaves --> recipe
  subs --> creatorPage
  creatorPage --> recipe

  recipe --> sheet
  recipe --> comments
  recipe --> report
  recipe --> cook
  recipe -->|"signed out"| signup
  recipe -->|"paid, not subscribed"| paywall
  paywall --> checkout
  checkout -->|"unlocked"| recipe

  mine --> newRecipe
  newRecipe -->|"if paid"| payoutSetup
  earnings --> payoutSetup
```
