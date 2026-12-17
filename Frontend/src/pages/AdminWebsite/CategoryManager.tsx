import { createBuggyCategory, deleteBuggyCategory, getBuggyCategories, renameBuggyCategory } from "@/api";
import NamedListManager from "./NamedListManager";

/** "Type buggy": the admin-managed options of that catalogue filter, ticked per buggy in the BuggyForm. */
export default function CategoryManager() {
  return (
    <NamedListManager
      id="categories"
      title="Type buggy"
      hint="De lijst in de filter 'Type buggy'. In het formulier van een buggy vink je aan welke erbij horen. Een type dat nog gebruikt wordt kan niet verwijderd worden. Begint de naam van een nieuw type met 'Duo', dan telt het in de filter 'Aantal kinderen' als 2 kinderen. 'Bouw je buggy' toont altijd dezelfde 6 types; een nieuw type komt daar niet bij."
      noun="type buggy"
      emptyText="Nog geen types."
      load={getBuggyCategories}
      create={(input) => createBuggyCategory(input.name)}
      update={(id, input) => renameBuggyCategory(id, input.name)}
      remove={deleteBuggyCategory}
    />
  );
}
