import { CatalogTabs } from "./tabs";

export default function CatalogLayout({ children }: LayoutProps<"/catalog">) {
  return (
    <div>
      <CatalogTabs />
      {children}
    </div>
  );
}
