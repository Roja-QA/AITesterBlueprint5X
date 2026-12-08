global_var=20
def func():
    local_var=10
    print(local_var)
    print(global_var)

func()
print(global_var)
# print(local_var)  # This will raise an error because local_var is not defined in this scope