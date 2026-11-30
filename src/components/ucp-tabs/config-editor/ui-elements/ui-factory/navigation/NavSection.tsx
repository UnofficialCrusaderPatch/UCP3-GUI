import { SectionDescription } from '../../../../../../config/ucp/common';
import sanitizeID from '../../sanitize-id';
import { useOpenSection } from '../sections/expansion';

function NavSection(navArgs: {
  subspec: SectionDescription;
  header: string;
  href: string;
  depth: number;
  parents: string[];
}) {
  const { subspec, header, href, depth, parents } = navArgs;
  const openSection = useOpenSection();
  const path = [...parents, href.slice(1)];
  return (
    <>
      <a
        className="config-navbar__link"
        href={href}
        onClick={(event) => {
          event.preventDefault();
          openSection(path);
        }}
      >
        {header}
      </a>
      <nav className="config-navbar__nav">
        {Object.keys(subspec.sections).map((key) => {
          const id = sanitizeID(`${href}-${key}`);
          return (
            <NavSection
              key={id}
              subspec={subspec.sections[key]}
              header={key}
              href={id}
              depth={depth + 1}
              parents={path}
            />
          );
        })}
      </nav>
    </>
  );
}

export default NavSection;
