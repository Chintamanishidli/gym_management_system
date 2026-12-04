import { useState } from 'react';

export default function MemberSearch({ onSearch }) {
  const [input, setInput] = useState('');

  function handleChange(event) {
    const value = event.target.value;
    setInput(value);

    // Restore all members immediately when the field is cleared.
    if (value.trim() === '') {
      onSearch('');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSearch(input.trim().toLowerCase());
  }

  return (
    <form
      className="member-search"
      role="search"
      aria-label="Search members"
      onSubmit={handleSubmit}
    >
      <label htmlFor="member-search">Search members</label>

      <input
        id="member-search"
        type="search"
        placeholder="Enter a name or phone number"
        value={input}
        onChange={handleChange}
        aria-describedby="member-search-help"
      />

      <small id="member-search-help">
        Press Enter to search. Clear the field to show all members.
      </small>
    </form>
  );
}