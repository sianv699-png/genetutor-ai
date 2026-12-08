// Заголовок вкладки и описание страницы (сама страница — клиентский компонент и не может их экспортировать)
export const metadata = {
  title: "Курсы",
  description: "Курсы по генетике от основ ДНК до генетики рака с квизами и практикой.",
};

export default function Layout({ children }) {
  return children;
}
