import type { ServiceCatalogItem, ServiceCategory } from "../lib/serviceCatalog";

type ServicePickerProps = {
  catalog: ServiceCatalogItem[];
  categories: ServiceCategory[];
  selectedKeys: string[];
  onChange: (keys: string[]) => void;
  allowFounder?: boolean;
};

export function ServicePicker({ catalog, categories, selectedKeys, onChange, allowFounder = false }: ServicePickerProps) {
  const available = catalog.filter((service) => allowFounder || !service.founderOnly);
  const groups = [...categories]
    .sort((left, right) => left.order - right.order)
    .map((category) => ({ ...category, services: available.filter((service) => service.category === category.key) }))
    .filter((group) => group.services.length > 0);

  function toggle(key: string) {
    onChange(selectedKeys.includes(key) ? selectedKeys.filter((item) => item !== key) : [...selectedKeys, key]);
  }

  return (
    <fieldset className="picker">
      <legend>
        Prestations souhaitées <small aria-live="polite">{selectedKeys.length ? `${selectedKeys.length} choisie${selectedKeys.length > 1 ? "s" : ""}` : "une ou plusieurs"}</small>
      </legend>
      {groups.map((group, index) => {
        const count = group.services.filter((service) => selectedKeys.includes(service.key)).length;
        const families = [...new Set(group.services.map((service) => service.subcategory))];
        return (
          <details key={group.key} open={index === 0}>
            <summary>{group.label}<span data-count={count || undefined}>{count || group.services.length}</span></summary>
            {families.map((family) => (
              <div key={family}>
                {families.length > 1 && <h4>{family}</h4>}
                {group.services.filter((service) => service.subcategory === family).map((service) => (
                  <label className="check" key={service.key}>
                    <input checked={selectedKeys.includes(service.key)} onChange={() => toggle(service.key)} type="checkbox" />
                    <span>{service.label}</span>
                  </label>
                ))}
              </div>
            ))}
          </details>
        );
      })}
    </fieldset>
  );
}
